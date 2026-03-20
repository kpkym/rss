'use client'

import type { FeedGroup, Profile } from '@/lib/types'
import { ArrowLeft, Plus, Save, Settings, Trash2, X } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'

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
    <div className="p-2 space-y-1">
      <div className="flex items-center justify-between px-2 pb-1">
        <span className="text-xs text-muted-foreground uppercase tracking-wide">All Profiles</span>
        <button
          onClick={() => setAdding(true)}
          className="h-5 w-5 flex items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-muted"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {adding && (
        <form onSubmit={handleAdd} className="flex items-center gap-1 px-1 pb-1">
          <input
            autoFocus
            placeholder="key"
            value={newKey}
            onChange={e => setNewKey(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setAdding(false)
                setNewKey('')
              }
            }}
            className="flex-1 min-w-0 rounded border border-input bg-background px-2 py-1 text-sm font-mono focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <Button type="submit" size="sm" className="h-7 px-2 text-sm" disabled={!newKey.trim()}>
            <Save className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 px-1"
            onClick={() => {
              setAdding(false)
              setNewKey('')
            }}
          >
            <X className="h-3 w-3" />
          </Button>
        </form>
      )}

      {profiles.map(profile => (
        <button
          key={profile.key}
          onClick={() => onSelect(profile.key)}
          className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
            selectedKey === profile.key
              ? 'bg-background border-l-2 border-primary pl-2 shadow-sm'
              : 'hover:bg-background/50'
          }`}
        >
          <span className={`flex h-7 w-7 items-center justify-center rounded-md text-sm font-bold ${
            selectedKey === profile.key ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
          }`}
          >
            {profile.key.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className={`text-sm font-medium font-mono ${selectedKey === profile.key ? 'text-foreground' : 'text-muted-foreground'}`}>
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
        </button>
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
    <div className="py-2">
      {/* General nav */}
      <div className="px-3 pb-1">
        <span className="text-xs text-muted-foreground uppercase tracking-wide">Settings</span>
      </div>
      <div className="px-2">
        <button
          onClick={onSelectGeneral}
          className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
            activeView.type === 'general'
              ? 'bg-background border-l-2 border-primary pl-2 shadow-sm'
              : 'hover:bg-background/50'
          }`}
        >
          <span className={`flex h-7 w-7 items-center justify-center rounded-md text-sm ${
            activeView.type === 'general' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
          }`}
          >
            <Settings className="h-3.5 w-3.5" />
          </span>
          <span className={`text-sm font-medium ${activeView.type === 'general' ? 'text-foreground' : 'text-muted-foreground'}`}>
            General
          </span>
        </button>
      </div>

      {/* Divider */}
      <div className="mx-3 my-2 h-px bg-border" />

      {/* Feed Groups */}
      <div className="px-3 pb-1 flex items-center justify-between">
        <span className="text-xs text-muted-foreground uppercase tracking-wide">Feed Groups</span>
        <button
          onClick={() => setAdding(true)}
          className="h-5 w-5 flex items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-muted"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {adding && (
        <form onSubmit={handleAddGroup} className="flex items-center gap-1 px-3 pb-1">
          <input
            autoFocus
            placeholder="Group name"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setAdding(false)
                setNewName('')
              }
            }}
            className="flex-1 min-w-0 rounded border border-input bg-background px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <Button type="submit" size="sm" className="h-7 px-2 text-sm" disabled={!newName.trim()}>
            <Save className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 px-1"
            onClick={() => {
              setAdding(false)
              setNewName('')
            }}
          >
            <X className="h-3 w-3" />
          </Button>
        </form>
      )}

      <div className="px-2 space-y-0.5">
        {groups.map(group => (
          <button
            key={group.id}
            onClick={() => onSelectGroup(group.id)}
            className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
              activeView.type === 'group' && activeView.groupId === group.id
                ? 'bg-background border-l-2 border-ring pl-2 shadow-sm'
                : 'hover:bg-background/50'
            }`}
          >
            <span className={`flex h-7 w-7 items-center justify-center rounded-md text-xs font-bold ${
              activeView.type === 'group' && activeView.groupId === group.id
                ? 'bg-ring/10 text-ring'
                : 'bg-muted text-muted-foreground'
            }`}
            >
              {group.name.substring(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0">
              <div className={`text-sm font-medium truncate ${
                activeView.type === 'group' && activeView.groupId === group.id ? 'text-foreground' : 'text-muted-foreground'
              }`}
              >
                {group.name}
              </div>
              <div className="text-xs text-muted-foreground">
                {group.feeds.length}
                {' '}
                feeds
              </div>
            </div>
          </button>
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
      <div className="flex items-center gap-3 border-b px-5 py-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold text-primary">
          {profile.key.charAt(0).toUpperCase()}
        </span>
        <div>
          <h2 className="text-base font-semibold font-mono text-foreground">{profile.key}</h2>
          <p className="text-sm text-muted-foreground">Profile settings</p>
        </div>
      </div>

      {/* Body */}
      <ScrollArea className="flex-1">
        <div className="p-5 space-y-5">
          <div className="space-y-1.5">
            <label className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Fetch Interval</label>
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
              <label className="text-sm font-medium uppercase tracking-wide text-muted-foreground">System Prompt</label>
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
      <div className="flex items-center justify-between border-t px-5 py-3">
        <Button onClick={handleSave} disabled={saving} size="sm">
          <Save className="h-3.5 w-3.5" />
          Save Changes
        </Button>
        {!isLastProfile && (
          confirmDelete
            ? (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-destructive">Delete?</span>
                  <Button variant="destructive" size="sm" className="h-7 text-sm" onClick={handleDelete}>Yes</Button>
                  <Button variant="ghost" size="sm" className="h-7 text-sm" onClick={() => setConfirmDelete(false)}>No</Button>
                </div>
              )
            : (
                <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive text-sm" onClick={handleDelete}>
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              )
        )}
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
      <div className="flex items-center gap-3 border-b px-5 py-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ring/10 text-sm font-bold text-ring">
          {group.name.substring(0, 2).toUpperCase()}
        </span>
        <div>
          <h2 className="text-base font-semibold text-foreground">{group.name}</h2>
          <p className="text-sm text-muted-foreground">
            {group.feeds.length}
            {' '}
            feeds
          </p>
        </div>
      </div>

      {/* Body */}
      <ScrollArea className="flex-1">
        <div className="p-5 space-y-4">
          {/* Group name */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Group Name</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </div>

          {/* Divider */}
          <div className="h-px bg-border" />

          {/* Feeds */}
          <div>
            <label className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Feeds</label>
            <div className="mt-2 space-y-0.5">
              {group.feeds.map(feed => (
                <div key={feed.id} className="group flex items-center gap-2 rounded-md px-2.5 py-2 hover:bg-muted/30">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                  <span className="text-sm font-medium text-foreground flex-1">{feed.name}</span>
                  <span className="text-xs text-muted-foreground truncate max-w-[180px]">{feed.url}</span>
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

            {addingFeed
              ? (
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
                    <Button type="submit" size="sm" className="h-7 px-2 text-sm" disabled={!feedName.trim() || !feedUrl.trim()}>
                      <Save className="h-3.5 w-3.5" />
                      Add
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-1"
                      onClick={() => {
                        setAddingFeed(false)
                        setFeedName('')
                        setFeedUrl('')
                      }}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </form>
                )
              : (
                  <button
                    onClick={() => setAddingFeed(true)}
                    className="mt-1 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add feed
                  </button>
                )}
          </div>
        </div>
      </ScrollArea>

      {/* Footer */}
      <div className="flex items-center justify-between border-t px-5 py-3">
        <Button onClick={handleSave} disabled={saving} size="sm">
          <Save className="h-3.5 w-3.5" />
          Save Changes
        </Button>
        {confirmDelete
          ? (
              <div className="flex items-center gap-2">
                <span className="text-sm text-destructive">Delete group?</span>
                <Button variant="destructive" size="sm" className="h-7 text-sm" onClick={handleDelete}>Yes</Button>
                <Button variant="ghost" size="sm" className="h-7 text-sm" onClick={() => setConfirmDelete(false)}>No</Button>
              </div>
            )
          : (
              <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive text-sm" onClick={handleDelete}>
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            )}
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
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {/* Left: Profiles */}
      <div className="w-64 shrink-0 border-r bg-sidebar flex flex-col">
        <div className="flex items-center gap-2 border-b px-3 py-3">
          <Button variant="ghost" size="icon" className="h-7 w-7" asChild>
            <Link href="/"><ArrowLeft className="h-4 w-4" /></Link>
          </Button>
          <h1 className="text-base font-semibold flex-1">Profiles</h1>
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
                <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
                  Select a profile
                </div>
              )}
      </div>

      {toast && <Toast message={toast} onDismiss={() => setToast(null)} />}
    </div>
  )
}
