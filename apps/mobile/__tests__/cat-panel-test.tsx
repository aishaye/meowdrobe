import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Text as RNText } from 'react-native'
import Closet from '@app/(tabs)/closet/index'
import Cat from '@app/cat'
import Help from '@app/help/[slug]'
import Move from '@app/item/move'
import { renderApp } from '@/test/renderApp'
import { makeItem, makeLocation } from '@/test/fixtures'

const Choose = () => <RNText>intake choose</RNText>
const NewOutfit = () => <RNText>new outfit</RNText>
const routes = { cat: Cat, '(tabs)/closet/index': Closet, 'intake/choose': Choose, '(tabs)/plan/outfit/new': NewOutfit, 'help/[slug]': Help, 'item/move': Move }
const seed = {
  locations: [makeLocation({ id: 'home', name: 'Home' }), makeLocation({ id: 'bag', name: 'Suitcase' })],
  items: [makeItem({ id: 'coat', name: 'Black coat', category: 'outerwear', primaryColor: 'black', locationId: 'home' }), makeItem({ id: 'boots', name: 'Boots', category: 'shoes', locationId: 'bag' })],
}

test('greets, offers five quick actions, and Add clothes opens the intake chooser', async () => {
  await renderApp(routes, { initialUrl: '/cat', seed })
  expect(screen.getByText('Tell me what you need.')).toBeOnTheScreen()
  for (const label of ['Add clothes', 'Find something', 'Where are my things?', 'Plan an outfit', 'Move an item']) expect(screen.getByRole('button', { name: label })).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Add clothes' }))
  await waitFor(() => expect(screen.getByText('intake choose')).toBeOnTheScreen())
})

test('typed "find my black coat" opens Closet with the search and category prefilled', async () => {
  await renderApp(routes, { initialUrl: '/cat', seed })
  await fireEvent.changeText(screen.getByLabelText('Ask the cat'), 'find my black coat')
  await fireEvent.press(screen.getByRole('button', { name: 'Go' }))
  await waitFor(() => expect(screen.getByLabelText('Search')).toHaveDisplayValue('black coat'))
  expect(screen.getByRole('button', { name: 'Outerwear', selected: true })).toBeOnTheScreen()
  await waitFor(() => expect(screen.getByLabelText('Black coat')).toBeOnTheScreen())
  expect(screen.queryByLabelText('Boots')).toBeNull()
})

test('"where are my things" shows places with counts inline and a tap opens that place', async () => {
  await renderApp(routes, { initialUrl: '/cat', seed })
  await fireEvent.changeText(screen.getByLabelText('Ask the cat'), 'where are my things')
  await fireEvent.press(screen.getByRole('button', { name: 'Go' }))
  await waitFor(() => expect(screen.getByText('Home · 1 item')).toBeOnTheScreen())
  expect(screen.getByText('Suitcase · 1 item')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Suitcase · 1 item' }))
  await waitFor(() => expect(screen.getByLabelText('Boots')).toBeOnTheScreen())
  expect(screen.queryByLabelText('Black coat')).toBeNull()
})

test('move opens Closet in pick mode; tapping an item opens the move sheet', async () => {
  await renderApp(routes, { initialUrl: '/cat', seed })
  await fireEvent.press(screen.getByRole('button', { name: 'Move an item' }))
  await waitFor(() => expect(screen.getByText('Pick an item to move')).toBeOnTheScreen())
  await waitFor(() => expect(screen.getByLabelText('Boots')).toBeOnTheScreen())
  await fireEvent.press(screen.getByLabelText('Boots'))
  await waitFor(() => expect(screen.getByText('Move to')).toBeOnTheScreen())
})

test('unrecognised text answers honestly, keeps the quick actions, and help shows articles', async () => {
  await renderApp(routes, { initialUrl: '/cat', seed })
  await fireEvent.changeText(screen.getByLabelText('Ask the cat'), 'tell me a joke')
  await fireEvent.press(screen.getByRole('button', { name: 'Go' }))
  await waitFor(() => expect(screen.getByText('I can help with adding, finding and moving clothes. Try one of these:')).toBeOnTheScreen())
  expect(screen.getByRole('button', { name: 'Find something' })).toBeOnTheScreen()
  await fireEvent.changeText(screen.getByLabelText('Ask the cat'), 'how do I delete an item')
  await fireEvent.press(screen.getByRole('button', { name: 'Go' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Delete an item' })).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Delete an item' }))
  await waitFor(() => expect(screen.getByText(/five seconds to tap Undo/)).toBeOnTheScreen())
})
