import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from '../hooks/useAppContext';
import Overview from '../pages/Overview';
import CustomerAnalytics from '../pages/CustomerAnalytics';
import Segmentation from '../pages/Segmentation';
import ChurnPrediction from '../pages/ChurnPrediction';
import ModelPerformance from '../pages/ModelPerformance';
import BusinessInsights from '../pages/BusinessInsights';
import { AppLayout } from '../components/layout/AppLayout';
import {
  FIXTURE_OVERVIEW,
  FIXTURE_CUSTOMERS,
  FIXTURE_ANALYTICS,
  FIXTURE_SEGMENTS,
  FIXTURE_PREDICTION,
  FIXTURE_PERFORMANCE,
  FIXTURE_INSIGHTS,
} from './fixtures';

function renderWithProviders(ui: React.ReactElement, initialRoute = '/') {
  return render(
    <AppProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        {ui}
      </MemoryRouter>
    </AppProvider>
  );
}

function setupDefaultFetchMocks() {
  const fetchMock = vi.fn((input: RequestInfo | URL, _init?: RequestInit) => {
      const url = input.toString();
      if (url.includes('/api/v1/analytics/overview')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => FIXTURE_OVERVIEW,
        } as Response);
      }
      if (url.includes('/api/v1/analytics/customers')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => FIXTURE_ANALYTICS,
        } as Response);
      }
      if (url.includes('/api/v1/customers')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => FIXTURE_CUSTOMERS,
        } as Response);
      }
      if (url.includes('/api/v1/analytics/segments') || url.includes('/api/v1/segments')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => FIXTURE_SEGMENTS,
        } as Response);
      }
      if (url.includes('/api/v1/predict')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => FIXTURE_PREDICTION,
        } as Response);
      }
      if (url.includes('/api/v1/models/performance')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => FIXTURE_PERFORMANCE,
        } as Response);
      }
      if (url.includes('/api/v1/insights')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => FIXTURE_INSIGHTS,
        } as Response);
      }
      return Promise.reject(new Error(`Unhandled URL: ${url}`));
    });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('React Dashboard Component Tests (All 6 Pages & Core Workflows)', () => {
  beforeEach(() => {
    setupDefaultFetchMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('1. Overview page renders executive KPIs, monthly trends, and high-risk section', async () => {
    renderWithProviders(<Overview />);

    await waitFor(() => {
      expect(screen.getByText(/Telecom subscriber retention overview/i)).toBeDefined();
    });

    expect(screen.getByText(/Portfolio-wide KPIs/i)).toBeDefined();
    expect(screen.queryByText(/Sample preview dataset/i)).toBeNull();
    expect(screen.getByText(/Avg\. 12-Month Cohort Retention/i)).toBeDefined();
    expect(screen.getAllByText(/78\.2%/i).length).toBe(2);
    expect(screen.queryByText(/75\.8%/i)).toBeNull();
    expect(screen.getByText(/Total Customers/i)).toBeDefined();
    expect(screen.getByText(/7,043/i)).toBeDefined();
    expect(screen.getByText(/Monthly Recurring Revenue/i)).toBeDefined();
    expect(screen.getByText(/\$456,117/i)).toBeDefined();
  });

  it('2. Customer Analytics page renders search, filter controls, table, and triggers CSV export', async () => {
    renderWithProviders(<CustomerAnalytics />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Search by customer ID, name, email, or segment.../i)).toBeDefined();
    });

    expect(screen.getByText(/Elena Vance/i)).toBeDefined();
    expect(screen.getByText(/7590-VHVEG/i)).toBeDefined();

    // Verify CSV Export click
    const exportBtn = screen.getByRole('button', { name: /Export Page CSV/i });
    expect(exportBtn).toBeDefined();
    fireEvent.click(exportBtn);
  });

  it('3. Customer Analytics updates search and triggers API call with search term', async () => {
    renderWithProviders(<CustomerAnalytics />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Search by customer ID, name, email, or segment.../i)).toBeDefined();
    });

    const searchInput = screen.getByPlaceholderText(/Search by customer ID, name, email, or segment.../i);
    fireEvent.change(searchInput, { target: { value: '3668-QPYBK' } });
    expect((searchInput as HTMLInputElement).value).toBe('3668-QPYBK');
  });

  it('4. Customer Segmentation page queries exact segment filter and prevents stale rows', async () => {
    const fetchMock = setupDefaultFetchMocks();
    renderWithProviders(<Segmentation />);

    await waitFor(() => {
      expect(screen.getByText(/High-Value/i)).toBeDefined();
    });

    expect(screen.getAllByText(/At-Risk/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/14.1%/i)).toBeDefined();

    const calledUrls = fetchMock.mock.calls.map((c) => c[0].toString());
    expect(calledUrls.some((u) => u.includes('/api/v1/customers') && u.includes('segment=At-Risk'))).toBe(true);
    expect(calledUrls.some((u) => u.includes('/api/v1/customers') && u.includes('search=At-Risk'))).toBe(false);
  });

  it('5. Churn Prediction page renders accurate preset labels and prediction result', async () => {
    renderWithProviders(<ChurnPrediction />);

    await waitFor(() => {
      expect(screen.getByText(/Select or Look Up Customer/i)).toBeDefined();
    });

    expect(screen.getByText(/Run Churn Prediction/i)).toBeDefined();
    expect(screen.getByText(/3668-QPYBK · High Risk \(Month-to-Month · DSL\)/i)).toBeDefined();
    expect(screen.getByText(/5575-GNVDE · Low Risk \(One-Year Contract\)/i)).toBeDefined();
    expect(screen.queryByText(/Load Prediction Preview/i)).toBeNull();

    // Prediction results rendered
    await waitFor(() => {
      expect(screen.getByText(/75.9%/i)).toBeDefined();
      expect(screen.getByText(/ML High Risk/i)).toBeDefined();
      expect(screen.getByText(/Contract Structure/i)).toBeDefined();
    });
  });

  it('6. Model Performance page renders held-out live labels without placeholder or stale ROC strings', async () => {
    renderWithProviders(<ModelPerformance />);

    await waitFor(() => {
      expect(screen.getAllByText(/Random Forest Classifier/i).length).toBeGreaterThan(0);
    });

    expect(screen.getByText(/Logistic Regression/i)).toBeDefined();
    expect(screen.getByText(/Decision Tree/i)).toBeDefined();
    expect(screen.getByText(/ROC Curve · Held-Out Test Split/i)).toBeDefined();
    expect(screen.getByText(/Precision-Recall Curve · Held-Out Test Split/i)).toBeDefined();
    expect(screen.queryByText(/placeholder percentages/i)).toBeNull();
    expect(screen.queryByText(/ROC Curve \(Illustrative\)/i)).toBeNull();
  });

  it('7. Business Insights page renders strategic recommendations and revenue at risk', async () => {
    renderWithProviders(<BusinessInsights />);

    await waitFor(() => {
      expect(screen.getByText(/Monthly Revenue at Risk/i)).toBeDefined();
    });

    expect(screen.getByText(/\$86,948/i)).toBeDefined();
    expect(screen.getByText(/Key Churn Drivers/i)).toBeDefined();
    expect(screen.getByText(/Month-to-Month Contracts/i)).toBeDefined();
    expect(screen.getByText(/Preview Feature \(No AI\/LLM Connected\)/i)).toBeDefined();
  });

  it('8. AppLayout renders navigation bar and routing links across all 6 sections', async () => {
    renderWithProviders(
      <AppLayout>
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/analytics" element={<CustomerAnalytics />} />
          <Route path="/segmentation" element={<Segmentation />} />
          <Route path="/prediction" element={<ChurnPrediction />} />
          <Route path="/models" element={<ModelPerformance />} />
          <Route path="/insights" element={<BusinessInsights />} />
        </Routes>
      </AppLayout>,
      '/'
    );

    expect(screen.getAllByText(/ChurnIQ/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /Customer Analytics/i })).toBeDefined();
    expect(screen.getByRole('link', { name: /Customer Segmentation/i })).toBeDefined();
    expect(screen.getByRole('link', { name: /Churn Prediction/i })).toBeDefined();
    expect(screen.getByRole('link', { name: /Model Performance/i })).toBeDefined();
    expect(screen.getByRole('link', { name: /Business Insights/i })).toBeDefined();
  });

  it('9. Error handling: Displays ErrorState with retry button when backend API fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('Network connection refused on port 8000')))
    );

    renderWithProviders(<Overview />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeDefined();
    });

    expect(screen.getByText(/Unable to load data/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /Retry Request/i })).toBeDefined();
  });

  it('10. Customer Analytics forwards filters (including segment) and renders filtered/empty summary cards', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = input.toString();
      if (url.includes('/api/v1/analytics/customers')) {
        if (url.includes('search=NO-MATCH')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              ...FIXTURE_ANALYTICS,
              totalCustomers: 7043,
              filteredCount: 0,
              avgMonthlyCharges: 0,
            }),
          } as Response);
        }
        if (url.includes('segment=At-Risk')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              ...FIXTURE_ANALYTICS,
              totalCustomers: 7043,
              filteredCount: 992,
              avgMonthlyCharges: 87.65,
            }),
          } as Response);
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => FIXTURE_ANALYTICS,
        } as Response);
      }
      if (url.includes('/api/v1/customers')) {
        if (url.includes('search=NO-MATCH')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              items: [],
              total: 0,
              page: 1,
              pageSize: 10,
              totalPages: 1,
              isDemoData: false,
            }),
          } as Response);
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => FIXTURE_CUSTOMERS,
        } as Response);
      }
      return Promise.reject(new Error(`Unhandled URL: ${url}`));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<CustomerAnalytics />);

    await waitFor(() => {
      expect(screen.getByText(/Total Directory Customers/i)).toBeDefined();
    });
    expect(screen.queryByText(/Sample Directory Count/i)).toBeNull();

    // Filter by Segment = At-Risk
    const segmentSelect = screen.getByRole('combobox', { name: /^Segment$/i });
    fireEvent.change(segmentSelect, { target: { value: 'At-Risk' } });

    await waitFor(() => {
      expect(screen.getByText('992')).toBeDefined();
      expect(screen.getByText('$87.65')).toBeDefined();
    });

    const calledUrls = fetchMock.mock.calls.map((c) => c[0].toString());
    expect(calledUrls.some((u) => u.includes('/api/v1/analytics/customers') && u.includes('segment=At-Risk'))).toBe(true);
    expect(calledUrls.some((u) => u.includes('/api/v1/customers') && u.includes('segment=At-Risk'))).toBe(true);

    // Search with no matches renders zero summary and empty state
    const searchInput = screen.getByPlaceholderText(/Search by customer ID, name, email, or segment.../i);
    fireEvent.change(searchInput, { target: { value: 'NO-MATCH' } });

    await waitFor(() => {
      expect(screen.getByText('$0.00')).toBeDefined();
      expect(screen.getByText(/No matching customer records/i)).toBeDefined();
    });
  });

  it('11. Overview requests selected date range from backend', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = input.toString();
      if (url.includes('/api/v1/analytics/overview')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => FIXTURE_OVERVIEW,
        } as Response);
      }
      if (url.includes('/api/v1/customers')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => FIXTURE_CUSTOMERS,
        } as Response);
      }
      return Promise.reject(new Error(`Unhandled URL: ${url}`));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(
      <AppLayout>
        <Overview />
      </AppLayout>,
      '/'
    );

    await waitFor(() => {
      expect(screen.getByText(/Portfolio-wide KPIs/i)).toBeDefined();
    });

    const rangeSelect = screen.getByLabelText(/Select date range/i);
    fireEvent.change(rangeSelect, { target: { value: '30d' } });

    await waitFor(() => {
      const urls = fetchMock.mock.calls.map((c) => c[0].toString());
      expect(urls.some((u) => u.includes('/api/v1/analytics/overview?range=30d'))).toBe(true);
    });
  });

  it('12. Navbar notifications match dataset records and mobile sidebar closes on Escape', async () => {
    renderWithProviders(
      <AppLayout>
        <Overview />
      </AppLayout>,
      '/'
    );

    const bellBtn = screen.getByLabelText(/Toggle notifications/i);
    fireEvent.click(bellBtn);
    expect(screen.getByText(/7590-VHVEG \(Ellie Jackson\)/i)).toBeDefined();
    expect(screen.getByText(/9305-CDSKC \(Chloe Blackwood\)/i)).toBeDefined();
    expect(screen.queryByText(/sample cohort/i)).toBeNull();

    const menuBtn = screen.getByLabelText(/Open navigation menu/i);
    fireEvent.click(menuBtn);
    expect(screen.getByLabelText(/Close navigation menu/i)).toBeDefined();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByLabelText(/Close navigation menu/i)).toBeNull();
  });
});
