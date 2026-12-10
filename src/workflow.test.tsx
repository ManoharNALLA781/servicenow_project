// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import App from './App';
import { ToastProvider } from './components/Toast';

beforeAll(() => { Element.prototype.scrollIntoView = () => {}; });
afterEach(() => { cleanup(); localStorage.clear(); });
const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><ToastProvider><App /></ToastProvider></MemoryRouter>);

describe('end-to-end: AI triage → map → route', () => {
  it('reports a scholarship problem, opens the department on the map and navigates to it', async () => {
    const user = userEvent.setup();
    renderAt('/assistant');
    await user.type(screen.getByLabelText('Describe your issue'), 'I have a scholarship problem, the amount is not credited');
    await user.click(screen.getByLabelText('Send'));
    expect(await screen.findByText('AI triage result', {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getAllByText('Scholarship Office').length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'Submit request' }));
    expect((await screen.findAllByText(/STU-\d{4}-0001/)).length).toBeGreaterThan(0);

    await user.click(screen.getAllByRole('link', { name: /Open on campus map/ })[0]);
    expect(await screen.findByText('You need to visit the Scholarship Office')).toBeTruthy();
    const admin = document.querySelector('[data-building="admin-block"]')!;
    expect(admin.getAttribute('data-role')).toBe('destination');
    expect(screen.getByTestId('dest-marker')).toBeTruthy();
    expect(screen.queryByTestId('route-path')).toBeNull(); // no route until a start is chosen

    await user.click(screen.getByRole('button', { name: 'Main Gate' }));
    expect(await screen.findByTestId('route-path')).toBeTruthy();
    expect(screen.getByTestId('start-marker')).toBeTruthy();
    const summary = within(screen.getByTestId('route-summary'));
    expect(summary.getAllByText(/^\d+ m$/, { selector: 'b' }).length).toBeGreaterThanOrEqual(1);
    expect(summary.getByText('Outdoor distance')).toBeTruthy();
    const steps = within(screen.getByTestId('route-steps')).getAllByRole('button');
    expect(steps.length).toBeGreaterThanOrEqual(3);
    expect(steps[steps.length - 1].textContent).toContain('arrived at Administrative Block');
    expect(screen.getAllByText('First Floor', { exact: false }).length).toBeGreaterThan(1); // dept card + indoor plan
    expect(screen.getByText(/Go up to the First Floor/)).toBeTruthy(); // configured indoor plan
  });

  it('is honest where indoor routing is not configured, and supports search + pick-on-map', async () => {
    const user = userEvent.setup();
    renderAt('/map');
    await user.type(screen.getByLabelText(/Search departments/), 'wifi');
    await user.keyboard('{Enter}');
    expect(await screen.findByText('You need to visit the IT Helpdesk')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Pick on map' }));
    await user.click(document.querySelector('[data-building="canteen"]')!);
    expect(await screen.findByTestId('route-path')).toBeTruthy();
    expect(screen.getByText(/Indoor routing isn’t configured/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Recalculate route/ }));
    expect(screen.getByTestId('route-path')).toBeTruthy();
  });

  it('opens a building from a click and shows floors and departments', async () => {
    const user = userEvent.setup();
    renderAt('/map');
    await user.click(document.querySelector('[data-building="admin-block"]')!);
    expect(await screen.findByText('Administrative Block', { selector: 'h2' })).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('tab', { name: /Building info/ }).getAttribute('aria-selected')).toBe('true'));
    await user.click(screen.getByRole('tab', { name: /First Floor/ }));
    expect(screen.getByText('Scholarship Office')).toBeTruthy();
  });
});
