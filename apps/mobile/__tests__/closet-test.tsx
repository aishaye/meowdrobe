import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import Closet from '@app/(tabs)/closet/index'
import { renderApp } from '@/test/renderApp'
import { makeItem, makeLocation } from '@/test/fixtures'

// cover images are decorative (hidden from accessibility), so queries must include hidden elements
const HIDDEN = { includeHiddenElements: true }
const routes = { '(tabs)/closet/index': Closet }
const home = makeLocation({ id: 'home', name: 'Home' })
const bag = makeLocation({ id: 'bag', name: 'Suitcase' })
const seed = {
  locations: [home, bag],
  items: [
    makeItem({ id: 'coat', name: 'Black coat', category: 'outerwear', locationId: 'home', images: [{ id: 'img1', itemId: 'coat', storagePath: 'me/items/coat/img1.jpg', width: 1, height: 1, sortOrder: 0 }] }),
    makeItem({ id: 'tee', name: '', category: 'tops', locationId: 'home' }),
    makeItem({ id: 'boots', name: 'Chelsea boots', category: 'shoes', locationId: 'bag' }),
  ],
}

test('filter resets to All places when the selected place is deleted', async () => {
  const { repos, client } = await renderApp(routes, { initialUrl: '/closet', seed })
  await waitFor(() => expect(screen.getByLabelText('Black coat')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Suitcase' }))
  await waitFor(() => expect(screen.queryByLabelText('Black coat')).toBeNull())
  await act(async () => {
    await repos.locations.remove('bag', null)
    await client.invalidateQueries({ queryKey: ['locations'] })
  })
  await waitFor(() => expect(screen.getByRole('button', { name: 'All places' })).toBeSelected())
  await waitFor(() => expect(screen.getByLabelText('Black coat')).toBeOnTheScreen())
})

test('empty closet shows the organizing cat with Add your clothes and Explore Starter Wardrobe', async () => {
  await renderApp(routes, { initialUrl: '/closet' })
  await waitFor(() => expect(screen.getByText('An empty wardrobe? Not for long.')).toBeOnTheScreen())
  expect(screen.getByRole('button', { name: 'Add your clothes' })).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Explore Starter Wardrobe' })).toBeOnTheScreen()
})

test('shows items with name or category label, filters by place, category and search', async () => {
  await renderApp(routes, { initialUrl: '/closet', seed })
  await waitFor(() => expect(screen.getByLabelText('Black coat')).toBeOnTheScreen())
  // 'Tops' is both the category chip and the unnamed item's card (label falls back to the category)
  expect(screen.getAllByLabelText('Tops')).toHaveLength(2)
  expect(screen.getByText('3 items')).toBeOnTheScreen()
  expect(screen.getByTestId('cell-boots')).toHaveStyle({ maxWidth: '50%' })

  await fireEvent.press(screen.getByRole('button', { name: 'Suitcase' }))
  await waitFor(() => expect(screen.queryByLabelText('Black coat')).toBeNull())
  expect(screen.getByLabelText('Chelsea boots')).toBeOnTheScreen()

  await fireEvent.press(screen.getByRole('button', { name: 'All places' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Outerwear' }))
  await waitFor(() => expect(screen.getByText('1 item')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Outerwear' }))

  await fireEvent.changeText(screen.getByLabelText('Search'), 'boots')
  await waitFor(() => expect(screen.getByText('1 item')).toBeOnTheScreen())
  expect(screen.getByLabelText('Chelsea boots')).toBeOnTheScreen()

  await fireEvent.changeText(screen.getByLabelText('Search'), 'zzz')
  await waitFor(() => expect(screen.getByText('Nothing matches your search.')).toBeOnTheScreen())
})

test('item with an uploaded photo renders a signed image, item without one shows the category placeholder', async () => {
  const { repos, client } = await renderApp(routes, { initialUrl: '/closet', seed })
  await repos.storage.upload('me/items/coat/img1.jpg', { bytes: new Uint8Array([1]), width: 1, height: 1, contentType: 'image/jpeg' })
  await client.invalidateQueries({ queryKey: ['signed-url'] })
  await waitFor(() => expect(screen.getByTestId('image-me/items/coat/img1.jpg', HIDDEN)).toBeOnTheScreen())
  expect(screen.getByTestId('image-me/items/coat/img1.jpg', HIDDEN).props.source[0]).toMatchObject({ uri: 'memory://me/items/coat/img1.jpg?token=signed' })
  expect(screen.getByTestId('placeholder-tee', HIDDEN)).toBeOnTheScreen()
})

test('shows an error with Retry when loading fails', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/closet', seed })
  await waitFor(() => expect(screen.getByLabelText('Black coat')).toBeOnTheScreen())
  const original = repos.items.list
  repos.items.list = () => Promise.reject(new Error('Network request failed'))
  await fireEvent.press(screen.getByRole('button', { name: 'Refresh' }))
  await waitFor(() => expect(screen.getByText("You're offline. Try again when you're back online")).toBeOnTheScreen())
  repos.items.list = original
  await fireEvent.press(screen.getByRole('button', { name: 'Retry' }))
  await waitFor(() => expect(screen.getByLabelText('Black coat')).toBeOnTheScreen())
})

test('batches cover signed urls into one call for the whole grid', async () => {
  const img = (id: string) => ({ id: `i-${id}`, itemId: id, storagePath: `me/items/${id}/i.jpg`, width: 1, height: 1, sortOrder: 0 })
  const { repos, client } = await renderApp(routes, {
    initialUrl: '/closet',
    seed: { locations: [home], items: [makeItem({ id: 'a', name: 'A', images: [img('a')] }), makeItem({ id: 'b', name: 'B', images: [img('b')] })] },
  })
  const spy = jest.spyOn(repos.storage, 'signedUrls')
  for (const id of ['a', 'b']) await repos.storage.upload(`me/items/${id}/i.jpg`, { bytes: new Uint8Array([1]), width: 1, height: 1, contentType: 'image/jpeg' })
  // подписи уже могли быть запрошены до загрузки файлов; перезапрашиваем
  await client.invalidateQueries({ queryKey: ['signed-url'] })
  await waitFor(() => expect(screen.getByTestId('image-me/items/a/i.jpg', HIDDEN)).toBeOnTheScreen())
  expect(screen.getByTestId('image-me/items/b/i.jpg', HIDDEN)).toBeOnTheScreen()
  expect(spy.mock.calls.length).toBeGreaterThan(0)
  for (const call of spy.mock.calls) expect(call[0]).toEqual(['me/items/a/i.jpg', 'me/items/b/i.jpg'])
})

test('route params q and category preselect the filter', async () => {
  await renderApp(routes, { initialUrl: '/closet?q=boots&category=shoes', seed })
  await waitFor(() => expect(screen.getByLabelText('Chelsea boots')).toBeOnTheScreen())
  expect(screen.queryByLabelText('Black coat')).toBeNull()
  expect(screen.getByText('1 item')).toBeOnTheScreen()
})
