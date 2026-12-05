import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Pressable, Text as RNText } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { ToastProvider, useToast } from '@/ui/Toast'

function Trigger({ onTimeout, onUndo }: { onTimeout: () => void; onUndo: () => void }) {
  const toast = useToast()
  return (
    <Pressable onPress={() => toast.show({ message: 'Item deleted', action: { label: 'Undo', onPress: onUndo }, durationMs: 5000, onTimeout })}>
      <RNText>fire</RNText>
    </Pressable>
  )
}

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

test('shows a toast, runs onTimeout after duration and hides', async () => {
  const onTimeout = jest.fn()
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
    <ThemeProvider>
      <ToastProvider>
        <Trigger onTimeout={onTimeout} onUndo={() => {}} />
      </ToastProvider>
    </ThemeProvider>
    </SafeAreaProvider>,
  )
  await fireEvent.press(screen.getByText('fire'))
  expect(screen.getByText('Item deleted')).toBeOnTheScreen()
  await act(async () => { jest.advanceTimersByTime(5000) })
  expect(onTimeout).toHaveBeenCalledTimes(1)
  expect(screen.queryByText('Item deleted')).toBeNull()
})

test('pressing the action cancels the timeout', async () => {
  const onTimeout = jest.fn()
  const onUndo = jest.fn()
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
    <ThemeProvider>
      <ToastProvider>
        <Trigger onTimeout={onTimeout} onUndo={onUndo} />
      </ToastProvider>
    </ThemeProvider>
    </SafeAreaProvider>,
  )
  await fireEvent.press(screen.getByText('fire'))
  await fireEvent.press(screen.getByRole('button', { name: 'Undo' }))
  expect(onUndo).toHaveBeenCalledTimes(1)
  await act(async () => { jest.advanceTimersByTime(6000) })
  expect(onTimeout).not.toHaveBeenCalled()
  expect(screen.queryByText('Item deleted')).toBeNull()
})

function Two({ a, b }: { a: () => void; b: () => void }) {
  const toast = useToast()
  return (
    <>
      <Pressable onPress={() => toast.show({ message: 'Toast A', durationMs: 5000, onTimeout: a })}>
        <RNText>fire A</RNText>
      </Pressable>
      <Pressable onPress={() => toast.show({ message: 'Toast B', durationMs: 5000, onTimeout: b })}>
        <RNText>fire B</RNText>
      </Pressable>
    </>
  )
}

test('replacing a toast runs the previous onTimeout immediately', async () => {
  const a = jest.fn()
  const b = jest.fn()
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ThemeProvider>
        <ToastProvider>
          <Two a={a} b={b} />
        </ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  )
  await fireEvent.press(screen.getByText('fire A'))
  await act(async () => { jest.advanceTimersByTime(2000) })
  await fireEvent.press(screen.getByText('fire B'))
  expect(a).toHaveBeenCalledTimes(1)
  expect(screen.getByText('Toast B')).toBeOnTheScreen()
  expect(screen.queryByText('Toast A')).toBeNull()
  await act(async () => { jest.advanceTimersByTime(5000) })
  expect(b).toHaveBeenCalledTimes(1)
  expect(a).toHaveBeenCalledTimes(1)
})

test('unmount runs the pending onTimeout', async () => {
  const onTimeout = jest.fn()
  const { unmount } = await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ThemeProvider>
        <ToastProvider>
          <Trigger onTimeout={onTimeout} onUndo={() => {}} />
        </ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  )
  await fireEvent.press(screen.getByText('fire'))
  await unmount()
  expect(onTimeout).toHaveBeenCalledTimes(1)
})
