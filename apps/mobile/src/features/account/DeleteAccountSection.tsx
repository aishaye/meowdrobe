import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Text } from '@/ui/Text'
import { useDeleteAccount } from './useDeleteAccount'

export function DeleteAccountSection() {
  const t = useTheme()
  const { run, busy } = useDeleteAccount()
  return (
    <Card style={{ gap: t.spacing(3), borderColor: t.colors.danger }}>
      <Text variant="title">Your data</Text>
      <Text variant="secondary">Delete every item, photo, place and outfit, and the account itself. You will get a fresh guest wardrobe.</Text>
      <Button label="Delete my data" variant="ghost" onPress={() => void run()} loading={busy} />
    </Card>
  )
}
