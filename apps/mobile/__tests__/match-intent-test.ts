import { matchIntent } from '@/lib/assistant/match-intent'

test('add', () => {
  expect(matchIntent('add a new coat')).toEqual({ kind: 'add' })
  expect(matchIntent('I want to upload photos')).toEqual({ kind: 'add' })
})

test('find with category and colour extracted, rest kept as query', () => {
  expect(matchIntent('find my black coat')).toEqual({ kind: 'find', query: 'black coat', category: 'outerwear', color: 'black' })
  expect(matchIntent('where is my red dress')).toEqual({ kind: 'find', query: 'red dress', category: 'dresses', color: 'red' })
  expect(matchIntent('do I have sneakers')).toEqual({ kind: 'find', query: 'sneakers', category: 'shoes', color: null })
  expect(matchIntent('show me COS')).toEqual({ kind: 'find', query: 'cos', category: null, color: null })
})

test('where (overview), outfit, move, help', () => {
  expect(matchIntent('where are my things')).toEqual({ kind: 'where' })
  expect(matchIntent("what's in my suitcase")).toEqual({ kind: 'where' })
  expect(matchIntent('plan an outfit for tomorrow')).toEqual({ kind: 'outfit' })
  expect(matchIntent('what should I wear')).toEqual({ kind: 'outfit' })
  expect(matchIntent('move the boots to the suitcase')).toEqual({ kind: 'move', query: 'boots suitcase' })
  expect(matchIntent('pack my jeans')).toEqual({ kind: 'move', query: 'jeans' })
  expect(matchIntent('how do I delete an item')).toEqual({ kind: 'help', query: 'delete an item' })
  expect(matchIntent('help')).toEqual({ kind: 'help', query: '' })
})

test('unknown and empty input never guess', () => {
  expect(matchIntent('')).toEqual({ kind: 'unknown' })
  expect(matchIntent('   ')).toEqual({ kind: 'unknown' })
  expect(matchIntent('tell me a joke')).toEqual({ kind: 'unknown' })
  expect(matchIntent('weather tomorrow')).toEqual({ kind: 'unknown' })
})

test('typographic apostrophe in an overview question', () => {
  expect(matchIntent('what’s in my suitcase')).toEqual({ kind: 'where' })
})

test('filler words are not part of the find query', () => {
  expect(matchIntent('where did I put my coat')).toEqual({ kind: 'find', query: 'coat', category: 'outerwear', color: null })
})
