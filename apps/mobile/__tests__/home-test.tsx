import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Text } from 'react-native'
import Home from '@app/(tabs)/index'
import { renderApp } from '@/test/renderApp'
import { makeItem, makeLocation } from '@/test/fixtures'

const Choose = () => <Text>intake choose</Text>
const Starter = () => <Text>starter wardrobe</Text>
const Style = () => <Text>style screen</Text>
const routes = { '(tabs)/index': Home, 'intake/choose': Choose, 'starter-wardrobe': Starter, '(tabs)/style/index': Style }

test('empty home shows the organizing cat with both actions', async () => {
  await renderApp(routes, { initialUrl: '/' })
  await waitFor(() => expect(screen.getByText('An empty wardrobe? Not for long.')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Add your clothes' }))
  await waitFor(() => expect(screen.getByText('intake choose')).toBeOnTheScreen())
})

test('empty home: Explore Starter Wardrobe opens the starter library', async () => {
  await renderApp(routes, { initialUrl: '/' })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Explore Starter Wardrobe' })).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Explore Starter Wardrobe' }))
  await waitFor(() => expect(screen.getByText('starter wardrobe')).toBeOnTheScreen())
})

test('home summarises items per place and switches the current place', async () => {
  const { repos } = await renderApp(routes, {
    initialUrl: '/',
    seed: {
      locations: [makeLocation({ id: 'home', name: 'Home' }), makeLocation({ id: 'bag', name: 'Suitcase' })],
      items: [makeItem({ id: 'a', name: 'Coat', locationId: 'home' }), makeItem({ id: 'b', name: 'Boots', locationId: 'bag' }), makeItem({ id: 'c', locationId: null })],
      profile: { currentLocationId: 'home' },
    },
  })
  await waitFor(() => expect(screen.getByText('3 items in 2 places')).toBeOnTheScreen())
  expect(screen.getByText('1 item here')).toBeOnTheScreen()
  expect(screen.getByText('Recent')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Suitcase' }))
  await waitFor(() => expect(repos.state.profile.currentLocationId).toBe('bag'))
})

test('dashboard cat sleeps, wakes on tap, offers actions, and Generate opens the generator', async () => {
  await renderApp(routes, { initialUrl: '/', seed: { items: [makeItem({ id: 'a', name: 'Coat' })] } })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Wake the Meowdrobe cat' })).toBeOnTheScreen())
  expect(screen.queryByTestId('cat-actions')).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'Wake the Meowdrobe cat' }))
  await waitFor(() => expect(screen.getByText("Finally, you're here. What are we wearing today?")).toBeOnTheScreen(), { timeout: 3000 })
  for (const label of ['Generate an outfit', 'What should I wear today?', 'Plan my week', 'Add clothes', 'Help me pack']) expect(screen.getAllByRole('button', { name: label }).length).toBeGreaterThan(0)
  await fireEvent.press(screen.getByRole('button', { name: 'Generate an outfit' }))
  await waitFor(() => expect(screen.getByText('style screen')).toBeOnTheScreen())
})

test('closing the cat menu puts her back to sleep', async () => {
  await renderApp(routes, { initialUrl: '/' })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Wake the Meowdrobe cat' })).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Wake the Meowdrobe cat' }))
  await waitFor(() => expect(screen.getByTestId('cat-actions')).toBeOnTheScreen(), { timeout: 3000 })
  await fireEvent.press(screen.getByRole('button', { name: "Close the cat's menu" }))
  await waitFor(() => expect(screen.queryByTestId('cat-actions')).toBeNull())
  expect(screen.getByRole('button', { name: 'Wake the Meowdrobe cat' })).toBeOnTheScreen()
})
