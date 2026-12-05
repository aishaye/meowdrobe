import { fireEvent, render, screen } from '@testing-library/react-native'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'

const wrap = (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>)

test('calls onPress and exposes an accessible label', async () => {
  const onPress = jest.fn()
  await wrap(<Button label="Add clothes" onPress={onPress} />)
  fireEvent.press(screen.getByRole('button', { name: 'Add clothes' }))
  expect(onPress).toHaveBeenCalledTimes(1)
})

test('does not call onPress while loading and shows busy state', async () => {
  const onPress = jest.fn()
  await wrap(<Button label="Save" onPress={onPress} loading />)
  const btn = screen.getByRole('button', { name: 'Save' })
  fireEvent.press(btn)
  expect(onPress).not.toHaveBeenCalled()
  expect(btn).toBeBusy()
  expect(btn).toBeDisabled()
})

test('has a touch target of at least 48', async () => {
  await wrap(<Button label="Go" onPress={() => {}} />)
  const btn = screen.getByRole('button', { name: 'Go' })
  expect(btn).toHaveStyle({ minHeight: 48 })
})
