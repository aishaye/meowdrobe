import AsyncStorage from '@react-native-async-storage/async-storage'
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Stack } from 'expo-router'
import { Text as RNText } from 'react-native'
import OnboardingLayout from '@app/(onboarding)/_layout'
import OnboardingIndex from '@app/(onboarding)/index'
import Welcome from '@app/(onboarding)/welcome'
import Preferences from '@app/(onboarding)/preferences'
import FirstLocation from '@app/(onboarding)/first-location'
import FirstClothes from '@app/(onboarding)/first-clothes'
import Starter from '@app/(onboarding)/starter'
import RealHome from '@app/(tabs)/index'
import Review from '@app/intake/review'
import { FLAG_ONBOARDING_DISMISSED, getFlag } from '@/data/local-flags'
import { useOnboarding } from '@/features/onboarding/OnboardingProvider'
import { renderApp } from '@/test/renderApp'
import { makeLocation, pickedImage } from '@/test/fixtures'
import type { PickResult } from '@/data/types'

const Home = () => <RNText>home screen</RNText>
const Choose = () => <RNText>intake choose</RNText>
const routes = { '(onboarding)/_layout': OnboardingLayout,  '(onboarding)/welcome': Welcome, '(onboarding)/preferences': Preferences, '(onboarding)/first-location': FirstLocation, '(onboarding)/starter': Starter, '(onboarding)/first-clothes': FirstClothes, '(tabs)/index': Home, 'intake/choose': Choose }

beforeEach(() => AsyncStorage.clear())

test('Explore first marks onboarding dismissed and goes Home', async () => {
  await renderApp(routes, { initialUrl: '/welcome' })
  expect(screen.getByText('Get started')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Explore first' }))
  await waitFor(() => expect(screen.getByText('home screen')).toBeOnTheScreen())
  expect(await getFlag(FLAG_ONBOARDING_DISMISSED)).toBe(true)
})

test('preferences: progress 2 of 5, answers saved, skip keeps going', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/preferences' })
  expect(screen.getByText('2 of 5')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Find things faster' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }))
  await waitFor(() => expect(screen.getByText('3 of 5')).toBeOnTheScreen())
  expect(repos.state.profile.preferences).toEqual({ goal: 'find' })
  await fireEvent.press(screen.getByRole('button', { name: 'Skip' }))
  await waitFor(() => expect(screen.getByText('4 of 5')).toBeOnTheScreen())
})

test('first place: creates the place, makes it current, then first clothes leads to the chooser', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/first-location' })
  await fireEvent.changeText(screen.getByLabelText('Name'), 'Berlin apartment')
  await fireEvent.press(screen.getByRole('button', { name: 'Suitcase' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }))
  await waitFor(() => expect(repos.state.locations).toHaveLength(1))
  expect(repos.state.locations[0]).toMatchObject({ name: 'Berlin apartment', kind: 'suitcase' })
  expect(repos.state.profile.currentLocationId).toBe(repos.state.locations[0].id)
  // Необязательный шаг Starter Wardrobe можно пропустить.
  await waitFor(() => expect(screen.getByText('4 of 5')).toBeOnTheScreen())
  expect(screen.getByText("Let's build your starter wardrobe.")).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Skip' }))
  await waitFor(() => expect(screen.getByText('5 of 5')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Add manually' }))
  await waitFor(() => expect(screen.getByText('intake choose')).toBeOnTheScreen())
  expect(await getFlag(FLAG_ONBOARDING_DISMISSED)).toBe(true)
})

test('starter wardrobe step: only the selected essentials are added, with their attributes, then the last step', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/starter', seed: { locations: [makeLocation({ id: 'home', name: 'Home' })], profile: { currentLocationId: 'home' } } })
  expect(screen.getByText('Select the essentials you already own. You can always add more later.')).toBeOnTheScreen()
  expect(screen.getByText("Let's start with the essentials. Which of these are already in your closet?")).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Select items to add' })).toBeDisabled()
  await fireEvent.press(screen.getByRole('checkbox', { name: 'White basic T-shirt' }))
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Classic blue jeans' }))
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Black boots' }))
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Black boots' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Add 2 items to my wardrobe' }))
  await waitFor(() => expect(repos.state.items).toHaveLength(2))
  const tee = repos.state.items.find((i) => i.name === 'White basic T-shirt')!
  expect(tee).toMatchObject({ category: 'tops', subcategory: 't-shirt', primaryColor: 'white', locationId: 'home', source: 'manual' })
  expect(tee.tags).toEqual(expect.arrayContaining(['starter:white-tee', 'layer:base', 'silhouette:regular']))
  expect(tee.seasons.length).toBeGreaterThan(0)
  await waitFor(() => expect(screen.getByText('Good taste. Those are in your closet now.')).toBeOnTheScreen())
  await waitFor(() => expect(screen.getByText('5 of 5')).toBeOnTheScreen(), { timeout: 5000 })
})

test('category filter narrows the starter grid', async () => {
  await renderApp(routes, { initialUrl: '/starter' })
  await fireEvent.press(screen.getByRole('button', { name: 'Shoes' }))
  expect(screen.getByRole('checkbox', { name: 'Black boots' })).toBeOnTheScreen()
  expect(screen.queryByRole('checkbox', { name: 'White basic T-shirt' })).toBeNull()
})

test('empty place name shows the validation text and does not advance', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/first-location' })
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }))
  await waitFor(() => expect(screen.getByText('Give the place a name (up to 60 characters)')).toBeOnTheScreen())
  expect(repos.state.locations).toHaveLength(0)
})

function GuardedRoot() {
  const { needsOnboarding } = useOnboarding()
  if (needsOnboarding === null) return null
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={needsOnboarding}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected guard={!needsOnboarding}>
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
    </Stack>
  )
}

test('new user starting at the root lands on welcome, not the first file of the group', async () => {
  await renderApp({ ...routes, '(onboarding)/index': OnboardingIndex, _layout: GuardedRoot })
  expect(await screen.findByText('Get started')).toBeOnTheScreen()
})

// Шаг «first clothes» с настоящим Home: тур стартует на Home, и он не должен перекрывать галерею или лист проверки.
const routesWithHome = { ...routes, '(tabs)/index': RealHome, 'intake/review': Review }
const seedWithPlace = { locations: [makeLocation({ id: 'home', name: 'Home' })], profile: { currentLocationId: 'home' } }

function deferredPick() {
  let resolve!: (r: PickResult) => void
  const promise = new Promise<PickResult>((r) => (resolve = r))
  return { resolve, library: () => promise }
}

test('choose from photos: onboarding stays until a photo is picked, the tour does not start under the picker', async () => {
  const pick = deferredPick()
  await renderApp(routesWithHome, { initialUrl: '/first-clothes', seed: seedWithPlace, media: { library: pick.library } })
  await fireEvent.press(screen.getByRole('button', { name: 'Choose from photos' }))
  await act(async () => {})
  expect(screen.getByText('5 of 5')).toBeOnTheScreen()
  expect(screen.queryByText(/of 6/)).toBeNull()
  expect(await getFlag(FLAG_ONBOARDING_DISMISSED)).not.toBe(true)
  await act(async () => pick.resolve({ status: 'ok', images: [pickedImage()] }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  expect(await getFlag(FLAG_ONBOARDING_DISMISSED)).toBe(true)
})

test('cancelling the picker keeps the user on the first clothes step', async () => {
  await renderApp(routesWithHome, { initialUrl: '/first-clothes', seed: seedWithPlace, media: { library: [] } })
  await fireEvent.press(screen.getByRole('button', { name: 'Choose from photos' }))
  await act(async () => {})
  expect(screen.getByText('5 of 5')).toBeOnTheScreen()
  expect(await getFlag(FLAG_ONBOARDING_DISMISSED)).not.toBe(true)
})

test('the tour waits while the review sheet is open and starts once the first item is saved', async () => {
  const { repos } = await renderApp(routesWithHome, { initialUrl: '/first-clothes', seed: seedWithPlace, media: { library: [pickedImage()] } })
  await fireEvent.press(screen.getByRole('button', { name: 'Choose from photos' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  expect(screen.queryByText(/of 6/)).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'Shoes' }))
  await fireEvent.changeText(screen.getByLabelText('Name'), 'Chelsea boots')
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(repos.state.items).toHaveLength(1))
  await waitFor(() => expect(screen.getByText('1 of 6')).toBeOnTheScreen())
})
