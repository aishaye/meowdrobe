import { useEffect, useRef, type ComponentRef, type PropsWithChildren } from 'react'
import { View } from 'react-native'
import { useTour } from './TourProvider'

/** Обёртка, которая сообщает туру экранные координаты своего содержимого. */
export function TourTarget({ name, children, style }: PropsWithChildren<{ name: string; style?: object }>) {
  const { registerRef, measure } = useTour()
  const ref = useRef<ComponentRef<typeof View>>(null)
  useEffect(() => {
    registerRef(name, ref)
    return () => registerRef(name, null)
  }, [name, registerRef])
  return (
    <View ref={ref} collapsable={false} onLayout={() => measure(name)} style={style}>
      {children}
    </View>
  )
}
