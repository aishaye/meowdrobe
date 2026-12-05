import { Redirect } from 'expo-router'

/** Корень группы: гейт убирает (tabs)/index, и «/» попадает сюда; ведём на первый шаг, а не на случайный файл группы. */
export default function OnboardingIndex() {
  return <Redirect href="/welcome" />
}
