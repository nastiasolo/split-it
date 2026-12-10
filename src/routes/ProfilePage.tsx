import { Card } from '@/components/ui/Card'
import { ThemeSwitcher } from '@/components/ui/ThemeSwitcher'

export function ProfilePage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">Profile</h1>
      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold">Appearance</h2>
        <ThemeSwitcher />
      </Card>
      <Card>
        <p className="text-sm text-muted">Display name and log out are added in Phase 4.</p>
      </Card>
    </div>
  )
}
