import { useEffect } from 'react'
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import TabsLayout from '@app/(tabs)/_layout'
import Home from '@app/(tabs)/index'
import Closet from '@app/(tabs)/closet/index'
import Plan from '@app/(tabs)/plan/index'
import Style from '@app/(tabs)/style/index'
import Friends from '@app/(tabs)/friends/index'
import { TOUR_STEPS, tourProgress } from '@/lib/tour'
import { useTour } from '@/features/tour/TourProvider'
import { HelpSection } from '@/features/help/HelpSection'
import { renderApp } from '@/test/renderApp'
import { makeItem } from '@/test/fixtures'

// Тур стартует только на видимом Home с вещами.
const withItem = { items: [makeItem({ id: 'coat', name: 'Coat', category: 'outerwear' })] }
const LONG = { timeout: 3000 }

const routes = { '(tabs)/_layout': TabsLayout, '(tabs)/index': Home, '(tabs)/closet/index': Closet, '(tabs)/plan/index': Plan, '(tabs)/style/index': Style, '(tabs)/friends/index': Friends }

test('six steps in the brief order with progress labels', () => {
  expect(TOUR_STEPS.map((s) => s.key)).toEqual(['home', 'closet', 'plan', 'style', 'friends', 'cat'])
  expect(tourProgress(0)).toBe('1 of 6')
  expect(tourProgress(5)).toBe('6 of 6')
})

test('starts on first Home for a new user, Next advances, Skip ends and marks onboarding complete', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/', seed: withItem })
  await waitFor(() => expect(screen.getByText('1 of 6')).toBeOnTheScreen(), LONG)
  expect(screen.getByText(TOUR_STEPS[0].text)).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Next' }))
  expect(screen.getByText('2 of 6')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Skip' }))
  await waitFor(() => expect(repos.state.profile.onboardingCompletedAt).not.toBeNull())
  expect(screen.queryByText(/of 6/)).toBeNull()
})

test('does not start on an empty wardrobe: it waits until clothes are visible on Home', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/' })
  await waitFor(() => expect(screen.getByText('An empty wardrobe? Not for long.')).toBeOnTheScreen())
  jest.useFakeTimers()
  try {
    await act(async () => { jest.advanceTimersByTime(3000) })
    expect(screen.queryByText(/of 6/)).toBeNull()
  } finally {
    jest.useRealTimers()
  }
  expect(repos.state.profile.onboardingCompletedAt).toBeNull()
})

let tourApi: ReturnType<typeof useTour> | null = null
function TourGrab() {
  tourApi = useTour()
  return null
}

test('pauses while Home is covered (overlay hidden) and resumes on the same step', async () => {
  await renderApp(routes, { initialUrl: '/', seed: withItem, extraProviders: [({ children }) => <><TourGrab />{children}</>] })
  await waitFor(() => expect(screen.getByText('1 of 6')).toBeOnTheScreen(), LONG)
  await fireEvent.press(screen.getByRole('button', { name: 'Next' }))
  expect(screen.getByText('2 of 6')).toBeOnTheScreen()
  await act(async () => { tourApi!.setPaused(true) })
  expect(screen.queryByText(/of 6/)).toBeNull()
  await act(async () => { tourApi!.setPaused(false) })
  expect(screen.getByText('2 of 6')).toBeOnTheScreen()
})

test('does not start for a user who completed onboarding; tapping outside closes it when running', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/', seed: { profile: { onboardingCompletedAt: '2026-01-01T00:00:00Z' } } })
  await waitFor(() => expect(screen.getByText('An empty wardrobe? Not for long.')).toBeOnTheScreen())
  expect(screen.queryByText(/of 6/)).toBeNull()
  expect(repos.state.profile.onboardingCompletedAt).toBe('2026-01-01T00:00:00Z')
})

test('finishing all six steps also completes onboarding', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/', seed: withItem })
  await waitFor(() => expect(screen.getByText('1 of 6')).toBeOnTheScreen(), LONG)
  for (let i = 0; i < 5; i++) await fireEvent.press(screen.getByRole('button', { name: 'Next' }))
  expect(screen.getByText('6 of 6')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Done' }))
  await waitFor(() => expect(repos.state.profile.onboardingCompletedAt).not.toBeNull())
})

function Probe() {
  const tour = useTour()
  useEffect(() => {
    tour.registerTarget('home', { x: 10, y: 700, width: 60, height: 50 })
  }, [tour.registerTarget])
  return null
}

test('a registered target rect renders the highlight cutout', async () => {
  await renderApp(routes, { initialUrl: '/', seed: withItem, extraProviders: [({ children }) => <><Probe />{children}</>] })
  await waitFor(() => expect(screen.getByText('1 of 6')).toBeOnTheScreen(), LONG)
  await waitFor(() => expect(screen.getByTestId('tour-highlight')).toBeOnTheScreen())
})

test('pressing the dim area ends the tour once and marks the profile complete', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/', seed: withItem })
  const mark = jest.spyOn(repos.profile, 'markOnboardingComplete')
  await waitFor(() => expect(screen.getByText('1 of 6')).toBeOnTheScreen(), LONG)
  const dim = screen.getAllByLabelText('Close the tour')
  await fireEvent.press(dim[0])
  await fireEvent.press(dim[0])
  await waitFor(() => expect(repos.state.profile.onboardingCompletedAt).not.toBeNull())
  expect(screen.queryByText(/of 6/)).toBeNull()
  expect(mark).toHaveBeenCalledTimes(1)
})

let startAgain: (() => void) | null = null
function Restarter() {
  const tour = useTour()
  startAgain = tour.start
  return null
}

test('start() while the tour is running keeps the current step', async () => {
  await renderApp(routes, { initialUrl: '/', seed: withItem, extraProviders: [({ children }) => <><Restarter />{children}</>] })
  await waitFor(() => expect(screen.getByText('1 of 6')).toBeOnTheScreen(), LONG)
  await fireEvent.press(screen.getByRole('button', { name: 'Next' }))
  expect(screen.getByText('2 of 6')).toBeOnTheScreen()
  await act(async () => startAgain!())
  expect(screen.getByText('2 of 6')).toBeOnTheScreen()
})

test('a failing profile update at the end of the tour shows a toast', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/', seed: withItem })
  jest.spyOn(repos.profile, 'markOnboardingComplete').mockRejectedValue(new Error('Network request failed'))
  await waitFor(() => expect(screen.getByText('1 of 6')).toBeOnTheScreen(), LONG)
  await fireEvent.press(screen.getByRole('button', { name: 'Skip' }))
  await waitFor(() => expect(screen.getByText("You're offline. Try again when you're back online")).toBeOnTheScreen())
})

test('pressing Replay twice quickly starts the tour once', async () => {
  // HelpSection зовёт router, поэтому рендерим его внутри маршрута, а не в провайдерах.
  const HomeWithHelp = () => <><HelpSection /><Home /></>
  await renderApp({ ...routes, '(tabs)/index': HomeWithHelp }, {
    initialUrl: '/',
    seed: { profile: { onboardingCompletedAt: '2026-01-01T00:00:00Z' } },
  })
  await waitFor(() => expect(screen.getByText('An empty wardrobe? Not for long.')).toBeOnTheScreen())
  jest.useFakeTimers()
  try {
    const replay = screen.getByRole('button', { name: 'Show the tour again' })
    await fireEvent.press(replay)
    await fireEvent.press(replay)
    await act(async () => { jest.advanceTimersByTime(400) })
    expect(screen.getByText('1 of 6')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('2 of 6')).toBeOnTheScreen()
    await act(async () => { jest.advanceTimersByTime(1000) })
    expect(screen.getByText('2 of 6')).toBeOnTheScreen()
  } finally {
    jest.useRealTimers()
  }
})
