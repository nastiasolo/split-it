import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { ThemeSwitcher } from '@/components/ui/ThemeSwitcher'
import { signOut } from '@/features/auth/api'
import { useSignedInUser } from '@/features/auth/useAuth'
import { useProfile, useUpdateDisplayName } from '@/features/profile/hooks'
import { displayNameSchema, type DisplayNameForm } from '@/features/profile/schema'
import { getErrorMessage } from '@/lib/errors'

export function ProfilePage() {
  const user = useSignedInUser()
  const profile = useProfile(user.id)
  const update = useUpdateDisplayName(user.id)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [saved, setSaved] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  const form = useForm<DisplayNameForm>({ resolver: zodResolver(displayNameSchema), defaultValues: { displayName: '' } })
  const { reset } = form
  useEffect(() => {
    if (profile.data) reset({ displayName: profile.data.displayName })
  }, [profile.data, reset])

  const onSubmit = form.handleSubmit(async ({ displayName }) => {
    setSaved(false)
    await update.mutateAsync(displayName)
    setSaved(true)
  })

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await signOut()
    } finally {
      queryClient.clear()
      navigate('/login', { replace: true })
    }
  }

  const name = profile.data?.displayName ?? user.email ?? ''

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <Avatar id={user.id} name={name} size="lg" />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-extrabold">{name}</h1>
          <p className="truncate text-sm text-muted">{user.email}</p>
        </div>
      </div>

      <Card>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <h2 className="font-bold">Your name</h2>
          <Input
            label="Display name"
            hint="This is how other travellers see you."
            autoComplete="nickname"
            maxLength={50}
            error={form.formState.errors.displayName?.message}
            disabled={profile.isPending}
            {...form.register('displayName', { onChange: () => setSaved(false) })}
          />
          {update.error && (
            <p role="alert" className="text-sm text-negative">
              {getErrorMessage(update.error)}
            </p>
          )}
          {saved && <p className="text-sm text-positive">Saved.</p>}
          <Button type="submit" className="self-start" loading={form.formState.isSubmitting} disabled={!form.formState.isDirty}>
            Save
          </Button>
        </form>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="font-bold">Appearance</h2>
        <ThemeSwitcher />
      </Card>

      <Button variant="secondary" size="lg" loading={signingOut} onClick={() => void handleSignOut()}>
        <LogOut className="size-4" aria-hidden />
        Log out
      </Button>
    </div>
  )
}
