import { screen, waitFor } from '@testing-library/react-native'
import TabsLayout from '@app/(tabs)/_layout'
import Home from '@app/(tabs)/index'
import Closet from '@app/(tabs)/closet/index'
import Plan from '@app/(tabs)/plan/index'
import Style from '@app/(tabs)/style/index'
import Friends from '@app/(tabs)/friends/index'
import { renderApp } from '@/test/renderApp'

const routes = {
  '(tabs)/_layout': TabsLayout,
  '(tabs)/index': Home,
  '(tabs)/closet/index': Closet,
  '(tabs)/plan/index': Plan,
  '(tabs)/style/index': Style,
  '(tabs)/friends/index': Friends,
}

test('shows the five tabs with visible labels', async () => {
  await renderApp(routes, { initialUrl: '/' })
  for (const label of ['Home', 'Closet', 'Plan', 'Style', 'Friends']) {
    expect(screen.getByLabelText(label)).toBeOnTheScreen()
  }
})

test('home shows the empty wardrobe copy from the brief', async () => {
  await renderApp(routes, { initialUrl: '/' })
  await waitFor(() => expect(screen.getByText('An empty wardrobe? Not for long.')).toBeOnTheScreen())
  expect(screen.getByRole('button', { name: 'Add your clothes' })).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Explore Starter Wardrobe' })).toBeOnTheScreen()
})

test('friends tab is never empty: both founders are there for a new user', async () => {
  await renderApp(routes, { initialUrl: '/friends' })
  expect(screen.getByTestId('friend-aisha')).toBeOnTheScreen()
  expect(screen.getByTestId('friend-aliya')).toBeOnTheScreen()
  expect(screen.queryByText('Add clothes')).toBeNull()
  expect(screen.queryByText(/outfit for today/i)).toBeNull()
})
