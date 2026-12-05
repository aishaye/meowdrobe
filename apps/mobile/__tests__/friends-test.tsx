import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Share } from 'react-native'
import Friends from '@app/(tabs)/friends/index'
import { renderApp } from '@/test/renderApp'
import { makeItem } from '@/test/fixtures'
import { starterById, starterToNewItem } from '@/features/starter/catalog'
import { CHALLENGES, parseFriends } from '@/lib/friends'
import type { Item } from '@/data/types'

function starter(id: string): Item {
  const n = starterToNewItem(starterById(id)!, null)
  return makeItem({ id, name: n.name, category: n.category, subcategory: n.subcategory ?? null, primaryColor: n.primaryColor, tags: n.tags ?? [], seasons: n.seasons ?? [], source: 'manual' })
}
const closet = ['white-tee', 'black-tee', 'black-jeans', 'blue-jeans', 'white-sneakers', 'black-hoodie'].map(starter)
const outfit = (id: string, name: string, itemIds: string[]) => ({ id, name, notes: null, itemIds, createdAt: '2026-11-30T00:00:00Z', updatedAt: '2026-11-30T00:00:00Z' })
const routes = { '(tabs)/friends/index': Friends }

test('challenge checks use the real pieces in the look', () => {
  const by = (id: string) => CHALLENGES.find((c) => c.id === id)!
  expect(by('monochrome').check([closet[1], closet[2]])).toBeNull()
  expect(by('monochrome').check([closet[0], closet[2]])).toMatch(/One color only/)
  expect(by('five-pieces').check(closet.slice(0, 5))).toBeNull()
  expect(by('layer-up').check([closet[1], closet[5]])).toBeNull()
  expect(by('layer-up').check([closet[1]])).toMatch(/sweater, hoodie/)
  expect(by('finish-it').check([closet[1]])).toMatch(/No accessories/)
  expect(parseFriends({ styled: [{ id: 1 }], challenges: { x: { status: 'nope' } } })).toEqual({ challenges: {}, styled: [], invites: 0 })
})

test('founders are friends by default; style me, challenges and invites work', async () => {
  const { repos } = await renderApp(routes, {
    initialUrl: '/friends',
    seed: { items: closet, outfits: [outfit('o-mix', 'Mixed look', ['white-tee', 'black-jeans']), outfit('o-black', 'All black', ['black-tee', 'black-jeans', 'white-sneakers'])] },
  })
  expect(screen.getByTestId('friend-aisha')).toBeOnTheScreen()
  expect(screen.getByTestId('friend-aliya')).toBeOnTheScreen()

  await fireEvent.press(screen.getByTestId('style-me-aliya'))
  await waitFor(() => expect(screen.getByText('Aliya just styled you.')).toBeOnTheScreen())
  expect(screen.getByTestId('styled-look')).toBeOnTheScreen()
  await fireEvent.press(screen.getByTestId('save-styled'))
  await waitFor(() => expect(repos.state.outfits.some((o) => o.name === 'Styled by Aliya')).toBe(true))

  await fireEvent.press(screen.getByTestId('join-monochrome'))
  await fireEvent.press(await screen.findByTestId('submit-monochrome-o-mix'))
  expect(screen.getByTestId('hint-monochrome')).toHaveTextContent(/One color only/)
  // Обувь не одежда: белые кеды с чёрным образом подходят.
  await fireEvent.press(screen.getByTestId('submit-monochrome-o-black'))
  await waitFor(() => expect(screen.getByTestId('challenges-done')).toHaveTextContent('1 of 4 done'))
  expect(parseFriends(repos.state.profile.preferences.friends).challenges.monochrome).toMatchObject({ status: 'done', outfitId: 'o-black' })

  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined })
  await fireEvent.press(screen.getByTestId('invite'))
  expect(share).toHaveBeenCalledWith({ message: expect.stringContaining('Meowdrobe') })
  await waitFor(() => expect(screen.getByText("You've sent 1 invite.")).toBeOnTheScreen())
})
