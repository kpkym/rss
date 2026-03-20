'use client'

import type { FeedGroup, Profile } from '@/lib/types'
import { ArrowLeft, Plus, Save, Settings, Trash2, X } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

// ─── Types ──────────────────────────────────────────────────────────────────

type ActiveView = { type: 'general' } | { type: 'group', groupId: number }

// ─── Toast ──────────────────────────────────────────────────────────────────

function Toast({ message, onDismiss }: { message: string, onDismiss: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 3000)
    return () => clearTimeout(t)
  }, [onDismiss])

  return (
    <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-md border bg-background px-4 py-3 text-sm shadow-lg">
      <span className="text-foreground">{message}</span>
      <button onClick={onDismiss} className="text-muted-foreground hover:text-foreground">
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}

// ─── Inline Input Form ──────────────────────────────────────────────────────

function InlineAddForm({
  placeholder,
  value,
  onChange,
  onSubmit,
  onCancel,
  disabled,
  className,
}: {
  placeholder: string
  value: string
  onChange: (v: string) => void
  onSubmit: (e: React.FormEvent) => void
  onCancel: () => void
  disabled?: boolean
  className?: string
}) {
  return (
    <form onSubmit={onSubmit} className={cn('flex items-center gap-1', className)}>
      <input
        autoFocus
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape')
            onCancel()
        }}
        className="flex-1 min-w-0 rounded-md border border-input bg-background px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
      />
      <Button type="submit" size="sm" className="h-7 px-2" disabled={disabled}>
        <Save className="h-3.5 w-3.5" />
      </Button>
      <Button type="button" variant="ghost" size="sm" className="h-7 px-1" onClick={onCancel}>
        <X className="h-3.5 w-3.5" />
      </Button>
    </form>
  )
}

// ─── ProfileList (Left Column) ──────────────────────────────────────────────

function ProfileList({
  profiles,
  selectedKey,
  onSelect,
  onAdd,
  onToast,
}: {
  profiles: Profile[]
  selectedKey: string | null
  onSelect: (key: string) => void
  onAdd: () => Promise<void>
  onToast: (msg: string) => void
}) {
  const [adding, setAdding] = useState(false)
  const [newKey, setNewKey] = useState('')

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newKey.trim())
      return
    try {
      const r = await fetch('/api/profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: newKey.trim() }),
      })
      if (!r.ok) {
        const data = await r.json()
        onToast(data.error || 'Failed to create profile')
        return
      }
      setNewKey('')
      setAdding(false)
      await onAdd()
      onToast('Profile created')
    }
    catch {
      onToast('Failed to create profile')
    }
  }

  return (
    <div className="p-2">
      <div className="flex items-center justify-between px-3 mb-2">
        <p className="text-xs font-medium text-muted-foreground">ALL PROFILES</p>
        <button
          onClick={() => setAdding(true)}
          className="h-5 w-5 flex items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-muted"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {adding && (
        <InlineAddForm
          placeholder="key"
          value={newKey}
          onChange={setNewKey}
          onSubmit={handleAdd}
          onCancel={() => {
            setAdding(false)
            setNewKey('')
          }}
          disabled={!newKey.trim()}
          className="px-1 mb-1"
        />
      )}

      {profiles.map(profile => (
        <Button
          key={profile.key}
          variant={selectedKey === profile.key ? 'secondary' : 'ghost'}
          className={cn(
            'w-full justify-start mb-0.5 h-auto py-2',
            selectedKey === profile.key && 'ring-1 ring-primary',
          )}
          onClick={() => onSelect(profile.key)}
        >
          <span className={cn(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-sm font-bold',
            selectedKey === profile.key ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground',
          )}
          >
            {profile.key.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 ml-1 text-left">
            <div className={cn(
              'text-sm font-medium font-mono',
              selectedKey === profile.key ? 'text-foreground' : 'text-muted-foreground',
            )}
            >
              {profile.key}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span>
                {profile.fetchInterval}
                min
              </span>
              {profile.aiEnabled && <span className="rounded bg-primary/10 px-1 text-primary">AI</span>}
            </div>
          </div>
        </Button>
      ))}

      {profiles.length === 0 && !adding && (
        <p className="px-2 py-4 text-sm text-muted-foreground text-center">No profiles yet</p>
      )}
    </div>
  )
}

// ─── ProfileNav (Middle Column) ─────────────────────────────────────────────

function ProfileNav({
  profileKey,
  groups,
  activeView,
  onSelectGeneral,
  onSelectGroup,
  onAddGroup,
  onToast,
}: {
  profileKey: string | null
  groups: FeedGroup[]
  activeView: ActiveView
  onSelectGeneral: () => void
  onSelectGroup: (groupId: number) => void
  onAddGroup: () => Promise<void>
  onToast: (msg: string) => void
}) {
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')

  const handleAddGroup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim() || !profileKey)
      return
    try {
      const r = await fetch('/api/feed-groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName.trim(), profileKey }),
      })
      if (!r.ok) {
        const data = await r.json()
        onToast(data.error || 'Failed to create group')
        return
      }
      setNewName('')
      setAdding(false)
      await onAddGroup()
      onToast('Group created')
    }
    catch {
      onToast('Failed to create group')
    }
  }

  if (!profileKey)
    return null

  return (
    <div className="p-2">
      {/* Settings nav */}
      <p className="px-3 text-xs font-medium text-muted-foreground mb-2">SETTINGS</p>
      <Button
        variant={activeView.type === 'general' ? 'secondary' : 'ghost'}
        className={cn(
          'w-full justify-start mb-1',
          activeView.type === 'general' && 'ring-1 ring-primary',
        )}
        onClick={onSelectGeneral}
      >
        <Settings className="mr-2 h-4 w-4" />
        General
      </Button>

      {/* Feed Groups */}
      <div className="mt-4">
        <div className="flex items-center justify-between px-3 mb-2">
          <p className="text-xs font-medium text-muted-foreground">FEED GROUPS</p>
          <button
            onClick={() => setAdding(true)}
            className="h-5 w-5 flex items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-muted"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {adding && (
          <InlineAddForm
            placeholder="Group name"
            value={newName}
            onChange={setNewName}
            onSubmit={handleAddGroup}
            onCancel={() => {
              setAdding(false)
              setNewName('')
            }}
            disabled={!newName.trim()}
            className="px-1 mb-1"
          />
        )}

        {groups.map(group => (
          <Button
            key={group.id}
            variant={activeView.type === 'group' && activeView.groupId === group.id ? 'secondary' : 'ghost'}
            className={cn(
              'w-full justify-start mb-0.5 h-auto py-2',
              activeView.type === 'group' && activeView.groupId === group.id && 'ring-1 ring-ring',
            )}
            onClick={() => onSelectGroup(group.id)}
          >
            <span className={cn(
              'flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-bold',
              activeView.type === 'group' && activeView.groupId === group.id
                ? 'bg-ring/10 text-ring'
                : 'bg-muted text-muted-foreground',
            )}
            >
              {group.name.substring(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0 ml-1 text-left">
              <div className={cn(
                'text-sm font-medium truncate',
                activeView.type === 'group' && activeView.groupId === group.id ? 'text-foreground' : 'text-muted-foreground',
              )}
              >
                {group.name}
              </div>
              <div className="text-xs text-muted-foreground">
                {group.feeds.length}
                {' '}
                feeds
              </div>
            </div>
          </Button>
        ))}
        {groups.length === 0 && !adding && (
          <p className="px-2 py-3 text-sm text-muted-foreground text-center">No groups yet</p>
        )}
      </div>
    </div>
  )
}

// ─── ProfileDetail (Right Panel — General) ──────────────────────────────────

function ProfileDetail({
  profile,
  isLastProfile,
  onSave,
  onDelete,
  onToast,
}: {
  profile: Profile
  isLastProfile: boolean
  onSave: () => Promise<void>
  onDelete: () => Promise<void>
  onToast: (msg: string) => void
}) {
  const [form, setForm] = useState({
    fetchInterval: profile.fetchInterval,
    aiEnabled: profile.aiEnabled,
    aiSystemPrompt: profile.aiSystemPrompt,
  })
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  // Reset form when profile changes
  useEffect(() => {
    setForm({
      fetchInterval: profile.fetchInterval,
      aiEnabled: profile.aiEnabled,
      aiSystemPrompt: profile.aiSystemPrompt,
    })
    setConfirmDelete(false)
  }, [profile.key, profile.fetchInterval, profile.aiEnabled, profile.aiSystemPrompt])

  const handleSave = async () => {
    setSaving(true)
    try {
      const r = await fetch(`/api/profiles/${profile.key}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (!r.ok)
        throw new Error('Failed to update profile')
      await onSave()
      onToast('Profile updated')
    }
    catch {
      onToast('Failed to update profile')
    }
    finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    try {
      const r = await fetch(`/api/profiles/${profile.key}`, { method: 'DELETE' })
      if (!r.ok) {
        const data = await r.json()
        onToast(data.error || 'Failed to delete profile')
        return
      }
      await onDelete()
      onToast('Profile deleted')
    }
    catch {
      onToast('Failed to delete profile')
    }
  }

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between border-b p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold text-primary">
            {profile.key.charAt(0).toUpperCase()}
          </span>
          <div>
            <h2 className="text-base font-semibold font-mono">{profile.key}</h2>
            <p className="text-sm text-muted-foreground">Profile settings</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!isLastProfile && (
            confirmDelete
              ? (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-destructive">Delete?</span>
                    <Button variant="destructive" size="sm" onClick={handleDelete}>Yes</Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>No</Button>
                  </div>
                )
              : (
                  <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" onClick={handleDelete}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )
          )}
        </div>
      </div>

      {/* Body */}
      <ScrollArea className="flex-1">
        <div className="p-6 max-w-3xl mx-auto space-y-6">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-muted-foreground">Fetch Interval</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                value={form.fetchInterval}
                onChange={e => setForm(f => ({ ...f, fetchInterval: Number(e.target.value) }))}
                className="w-20 rounded-md border border-input bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
              <span className="text-sm text-muted-foreground">minutes</span>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={form.aiEnabled}
              onChange={e => setForm(f => ({ ...f, aiEnabled: e.target.checked }))}
              className="rounded border-input"
            />
            AI analysis
          </label>

          {form.aiEnabled && (
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-muted-foreground">System Prompt</label>
              <textarea
                rows={8}
                value={form.aiSystemPrompt ?? ''}
                onChange={e => setForm(f => ({ ...f, aiSystemPrompt: e.target.value }))}
                className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Footer */}
      <div className="border-t p-3 flex justify-end">
        <Button onClick={handleSave} disabled={saving} size="sm">
          <Save className="mr-2 h-3.5 w-3.5" />
          Save Changes
        </Button>
      </div>
    </>
  )
}

// ─── GroupDetail (Right Panel — Group) ──────────────────────────────────────

function GroupDetail({
  group,
  onSave,
  onDelete,
  onRefresh,
  onToast,
}: {
  group: FeedGroup
  onSave: () => Promise<void>
  onDelete: () => Promise<void>
  onRefresh: () => Promise<void>
  onToast: (msg: string) => void
}) {
  const [name, setName] = useState(group.name)
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [addingFeed, setAddingFeed] = useState(false)
  const [feedName, setFeedName] = useState('')
  const [feedUrl, setFeedUrl] = useState('')

  useEffect(() => {
    setName(group.name)
    setConfirmDelete(false)
    setAddingFeed(false)
  }, [group.id, group.name])

  const handleSave = async () => {
    if (!name.trim())
      return
    setSaving(true)
    try {
      await fetch('/api/feed-groups', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: group.id, name: name.trim() }),
      })
      await onSave()
      onToast('Group updated')
    }
    catch {
      onToast('Failed to update group')
    }
    finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    try {
      await fetch('/api/feed-groups', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: group.id }),
      })
      await onDelete()
      onToast('Group deleted')
    }
    catch {
      onToast('Failed to delete group')
    }
  }

  const handleAddFeed = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!feedName.trim() || !feedUrl.trim())
      return
    try {
      await fetch('/api/feeds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groupId: group.id, name: feedName.trim(), url: feedUrl.trim() }),
      })
      setFeedName('')
      setFeedUrl('')
      setAddingFeed(false)
      await onRefresh()
      onToast('Feed added')
    }
    catch {
      onToast('Failed to add feed')
    }
  }

  const handleDeleteFeed = async (feedId: number) => {
    try {
      await fetch('/api/feeds', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: feedId }),
      })
      await onRefresh()
      onToast('Feed deleted')
    }
    catch {
      onToast('Failed to delete feed')
    }
  }

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between border-b p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ring/10 text-sm font-bold text-ring">
            {group.name.substring(0, 2).toUpperCase()}
          </span>
          <div>
            <h2 className="text-base font-semibold">{group.name}</h2>
            <p className="text-sm text-muted-foreground">
              {group.feeds.length}
              {' '}
              feeds
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {confirmDelete
            ? (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-destructive">Delete?</span>
                  <Button variant="destructive" size="sm" onClick={handleDelete}>Yes</Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>No</Button>
                </div>
              )
            : (
                <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" onClick={handleDelete}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
        </div>
      </div>

      {/* Body */}
      <ScrollArea className="flex-1">
        <div className="p-6 max-w-3xl mx-auto space-y-6">
          {/* Group name */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-muted-foreground">Group Name</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>

          {/* Feeds */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-muted-foreground">Feeds</label>
              {!addingFeed && (
                <button
                  onClick={() => setAddingFeed(true)}
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add feed
                </button>
              )}
            </div>

            <div className="space-y-0.5">
              {group.feeds.map(feed => (
                <div key={feed.id} className="group flex items-center gap-2 rounded-md px-3 py-2 hover:bg-muted/50">
                  <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                  <span className="text-sm font-medium flex-1 truncate">{feed.name}</span>
                  <span className="text-xs text-muted-foreground truncate max-w-[200px]">{feed.url}</span>
                  <button
                    onClick={() => handleDeleteFeed(feed.id)}
                    className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {group.feeds.length === 0 && !addingFeed && (
                <p className="py-3 text-sm text-muted-foreground text-center">No feeds yet. Add your first feed.</p>
              )}
            </div>

            {addingFeed && (
              <form onSubmit={handleAddFeed} className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  autoFocus
                  placeholder="Feed name"
                  value={feedName}
                  onChange={e => setFeedName(e.target.value)}
                  className="rounded-md border border-input bg-background px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-ring w-32"
                />
                <input
                  placeholder="Feed URL"
                  value={feedUrl}
                  onChange={e => setFeedUrl(e.target.value)}
                  className="rounded-md border border-input bg-background px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-ring flex-1 min-w-[160px]"
                />
                <Button type="submit" size="sm" className="h-7 px-2" disabled={!feedName.trim() || !feedUrl.trim()}>
                  <Save className="h-3.5 w-3.5 mr-1" />
                  Add
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-1"
                  onClick={() => {
                    setAddingFeed(false)
                    setFeedName('')
                    setFeedUrl('')
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </form>
            )}
          </div>
        </div>
      </ScrollArea>

      {/* Footer */}
      <div className="border-t p-3 flex justify-end">
        <Button onClick={handleSave} disabled={saving} size="sm">
          <Save className="mr-2 h-3.5 w-3.5" />
          Save Changes
        </Button>
      </div>
    </>
  )
}

// ─── Page ───────────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [groups, setGroups] = useState<FeedGroup[]>([])
  const [selectedProfileKey, setSelectedProfileKey] = useState<string | null>(null)
  const [activeView, setActiveView] = useState<ActiveView>({ type: 'general' })
  const [toast, setToast] = useState<string | null>(null)

  const fetchProfiles = useCallback(async () => {
    const r = await fetch('/api/profiles')
    const data: Profile[] = await r.json()
    setProfiles(data)
    setSelectedProfileKey(prev => (!prev && data.length > 0) ? data[0].key : prev)
  }, [])

  const fetchGroups = useCallback(async () => {
    const r = await fetch('/api/feed-groups')
    const data: FeedGroup[] = await r.json()
    setGroups(data)
  }, [])

  useEffect(() => {
    fetchProfiles().catch(console.error)
    fetchGroups().catch(console.error)
  }, [fetchProfiles, fetchGroups])

  const handleSelectProfile = (key: string) => {
    setSelectedProfileKey(key)
    setActiveView({ type: 'general' })
  }

  const selectedProfile = profiles.find(p => p.key === selectedProfileKey) ?? null
  const profileGroups = groups.filter(g => g.profileKey === selectedProfileKey)
  const selectedGroup = activeView.type === 'group'
    ? groups.find(g => g.id === activeView.groupId) ?? null
    : null

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Left: Profiles */}
      <div className="w-64 shrink-0 border-r bg-sidebar flex flex-col">
        <div className="flex items-center justify-between border-b p-4">
          <h1 className="text-base font-semibold">Profiles</h1>
        </div>
        <ScrollArea className="flex-1">
          <ProfileList
            profiles={profiles}
            selectedKey={selectedProfileKey}
            onSelect={handleSelectProfile}
            onAdd={fetchProfiles}
            onToast={setToast}
          />
        </ScrollArea>
        <div className="border-t p-3">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Link>
          </Button>
        </div>
      </div>

      {/* Middle: Nav */}
      <div className="w-80 shrink-0 border-r flex flex-col overflow-hidden">
        <ScrollArea className="flex-1">
          <ProfileNav
            profileKey={selectedProfileKey}
            groups={profileGroups}
            activeView={activeView}
            onSelectGeneral={() => setActiveView({ type: 'general' })}
            onSelectGroup={id => setActiveView({ type: 'group', groupId: id })}
            onAddGroup={fetchGroups}
            onToast={setToast}
          />
        </ScrollArea>
      </div>

      {/* Right: Detail */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {activeView.type === 'general' && selectedProfile
          ? (
              <ProfileDetail
                profile={selectedProfile}
                isLastProfile={profiles.length <= 1}
                onSave={fetchProfiles}
                onDelete={async () => {
                  const nextKey = profiles.find(p => p.key !== selectedProfileKey)?.key ?? null
                  setSelectedProfileKey(nextKey)
                  await fetchProfiles()
                }}
                onToast={setToast}
              />
            )
          : activeView.type === 'group' && selectedGroup
            ? (
                <GroupDetail
                  group={selectedGroup}
                  onSave={fetchGroups}
                  onDelete={async () => {
                    await fetchGroups()
                    setActiveView({ type: 'general' })
                  }}
                  onRefresh={fetchGroups}
                  onToast={setToast}
                />
              )
            : (
                <div className="flex-1 flex items-center justify-center text-muted-foreground">
                  <div className="text-center">
                    <p className="text-lg">Select a profile</p>
                    <p className="text-sm mt-1">Choose from the list on the left</p>
                  </div>
                </div>
              )}
      </div>

      {toast && <Toast message={toast} onDismiss={() => setToast(null)} />}
    </div>
  )
}
