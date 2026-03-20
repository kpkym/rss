'use client'

import type { DragEndEvent } from '@dnd-kit/core'
import type { Feed, Profile } from '@/lib/types'
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ArrowLeft, Copy, GripVertical, Pencil, Plus, Save, Settings, Trash2, X } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

// ─── Types ──────────────────────────────────────────────────────────────────

type ActiveView = { type: 'general' } | { type: 'feeds' }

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
    <form onSubmit={onSubmit} className={cn('flex items-center gap-1 outline-none', className)}>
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
}: {
  profiles: Profile[]
  selectedKey: string | null
  onSelect: (key: string) => void
  onAdd: () => Promise<void>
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
        toast.error(data.error || 'Failed to create profile')
        return
      }
      setNewKey('')
      setAdding(false)
      await onAdd()
      toast.success('Profile created')
    }
    catch {
      toast.error('Failed to create profile')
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
            selectedKey === profile.key && 'bg-accent',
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
  feeds,
  activeView,
  onSelectGeneral,
  onSelectFeeds,
}: {
  profileKey: string | null
  feeds: Feed[]
  activeView: ActiveView
  onSelectGeneral: () => void
  onSelectFeeds: () => void
}) {
  if (!profileKey)
    return null

  return (
    <div className="p-2">
      <p className="px-3 text-xs font-medium text-muted-foreground mb-2">SETTINGS</p>
      <Button
        variant={activeView.type === 'general' ? 'secondary' : 'ghost'}
        className={cn(
          'w-full justify-start mb-1',
          activeView.type === 'general' && 'bg-accent',
        )}
        onClick={onSelectGeneral}
      >
        <Settings className="mr-2 h-4 w-4" />
        General
      </Button>

      <Button
        variant={activeView.type === 'feeds' ? 'secondary' : 'ghost'}
        className={cn(
          'w-full justify-start mb-1',
          activeView.type === 'feeds' && 'bg-accent',
        )}
        onClick={onSelectFeeds}
      >
        <span className="mr-2 text-sm">
          {feeds.length}
        </span>
        Feeds
      </Button>
    </div>
  )
}

// ─── ProfileDetail (Right Panel — General) ──────────────────────────────────

function ProfileDetail({
  profile,
  isLastProfile,
  onSave,
  onDelete,
}: {
  profile: Profile
  isLastProfile: boolean
  onSave: () => Promise<void>
  onDelete: () => Promise<void>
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
      toast.success('Profile updated')
    }
    catch {
      toast.error('Failed to update profile')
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
        toast.error(data.error || 'Failed to delete profile')
        return
      }
      await onDelete()
      toast.success('Profile deleted')
    }
    catch {
      toast.error('Failed to delete profile')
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

// ─── SortableFeedItem ────────────────────────────────────────────────────────

function SortableFeedItem({
  feed,
  editingId,
  onEdit,
  onSave,
  onCancelEdit,
  onDelete,
  onClone,
}: {
  feed: Feed
  editingId: number | null
  onEdit: (feed: Feed) => void
  onSave: (id: number, name: string, url: string) => void
  onCancelEdit: () => void
  onDelete: (id: number) => void
  onClone: (feed: Feed) => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: feed.id })

  const [editName, setEditName] = useState(feed.name)
  const [editUrl, setEditUrl] = useState(feed.url)
  const isEditing = editingId === feed.id
  const itemRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isEditing) {
      setEditName(feed.name)
      setEditUrl(feed.url)
    }
  }, [isEditing, feed.name, feed.url])

  useEffect(() => {
    if (!isEditing)
      return
    function handleClickOutside(e: MouseEvent) {
      if (itemRef.current && !itemRef.current.contains(e.target as Node)) {
        onCancelEdit()
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isEditing, onCancelEdit])

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  return (
    <div ref={(node) => { setNodeRef(node); (itemRef as React.MutableRefObject<HTMLDivElement | null>).current = node }} style={style} className="group flex items-center gap-3 rounded-lg border border-border/60 px-4 py-3 hover:border-border hover:bg-muted/30 transition-colors">
      <button {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing text-muted-foreground/50 hover:text-muted-foreground shrink-0 touch-none">
        <GripVertical className="h-5 w-5" />
      </button>
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        {isEditing
          ? (
              <form
                className="flex flex-col gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  onSave(feed.id, editName.trim(), editUrl.trim())
                }}
              >
                <input
                  autoFocus
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  placeholder="Feed name"
                  onKeyDown={e => e.key === 'Escape' && onCancelEdit()}
                  className="rounded-md border border-input bg-background px-3 py-1.5 text-base font-medium focus:outline-none focus:ring-1 focus:ring-ring"
                />
                <input
                  value={editUrl}
                  onChange={e => setEditUrl(e.target.value)}
                  placeholder="Feed URL"
                  onKeyDown={e => e.key === 'Escape' && onCancelEdit()}
                  className="rounded-md border border-input bg-background px-3 py-1.5 text-sm text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                />
                <div className="flex gap-1">
                  <Button type="submit" size="sm" className="h-7 px-3" disabled={!editName.trim() || !editUrl.trim()}>
                    <Save className="h-3.5 w-3.5 mr-1" />
                    {' '}
                    Save
                  </Button>
                  <Button type="button" variant="ghost" size="sm" className="h-7 px-2" onClick={onCancelEdit}>
                    Cancel
                  </Button>
                </div>
              </form>
            )
          : (
              <div className="cursor-pointer" onClick={() => onEdit(feed)}>
                <div className="text-base font-medium truncate">{feed.name}</div>
                <div className="text-sm text-muted-foreground truncate">{feed.url}</div>
              </div>
            )}
      </div>
      {!isEditing && (
        <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={() => onClone(feed)}
            className="text-muted-foreground hover:text-foreground"
            title="Clone feed"
          >
            <Copy className="h-4 w-4" />
          </button>
          <button
            onClick={() => onDelete(feed.id)}
            className="text-muted-foreground hover:text-destructive"
            title="Delete feed"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  )
}

// ─── FeedsDetail (Right Panel — Feeds) ──────────────────────────────────────

function FeedsDetail({
  profileKey,
  feeds,
  onRefresh,
}: {
  profileKey: string
  feeds: Feed[]
  onRefresh: () => Promise<void>
}) {
  const [addingFeed, setAddingFeed] = useState(false)
  const [feedName, setFeedName] = useState('')
  const [feedUrl, setFeedUrl] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [localFeeds, setLocalFeeds] = useState(feeds)

  useEffect(() => {
    setLocalFeeds(feeds)
  }, [feeds])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id)
      return

    const oldIndex = localFeeds.findIndex(f => f.id === active.id)
    const newIndex = localFeeds.findIndex(f => f.id === over.id)
    const reordered = arrayMove(localFeeds, oldIndex, newIndex)
    setLocalFeeds(reordered)

    try {
      await fetch('/api/feeds', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          feeds: reordered.map((f, i) => ({ id: f.id, sort: i })),
        }),
      })
      await onRefresh()
      toast.success('Feed order updated')
    }
    catch {
      setLocalFeeds(feeds)
      toast.error('Failed to reorder feeds')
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
        body: JSON.stringify({ profileKey, name: feedName.trim(), url: feedUrl.trim() }),
      })
      setFeedName('')
      setFeedUrl('')
      setAddingFeed(false)
      await onRefresh()
      toast.success('Feed added')
    }
    catch {
      toast.error('Failed to add feed')
    }
  }

  const handleEditFeed = async (id: number, name: string, url: string) => {
    if (!name || !url)
      return
    try {
      await fetch('/api/feeds', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, name, url }),
      })
      setEditingId(null)
      await onRefresh()
      toast.success('Feed updated')
    }
    catch {
      toast.error('Failed to update feed')
    }
  }

  const handleCloneFeed = async (feed: Feed) => {
    try {
      const idx = localFeeds.findIndex(f => f.id === feed.id)
      const insertSort = idx + 1
      // Shift subsequent feeds down
      const shiftsNeeded = localFeeds.slice(insertSort).map((f, i) => ({ id: f.id, sort: insertSort + 1 + i }))
      if (shiftsNeeded.length > 0) {
        await fetch('/api/feeds', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ feeds: shiftsNeeded }),
        })
      }
      await fetch('/api/feeds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileKey, name: `${feed.name} (copy)`, url: feed.url, sort: insertSort }),
      })
      await onRefresh()
      toast.success('Feed cloned')
    }
    catch {
      toast.error('Failed to clone feed')
    }
  }

  const handleDeleteFeed = async (feedId: number) => {
    const deletedFeed = localFeeds.find(f => f.id === feedId)
    const deletedIndex = localFeeds.findIndex(f => f.id === feedId)
    try {
      await fetch('/api/feeds', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: feedId }),
      })
      await onRefresh()
      toast.warning('Feed deleted', deletedFeed
        ? {
            action: {
              label: 'Undo',
              onClick: async () => {
                try {
                  await fetch('/api/feeds', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ profileKey, name: deletedFeed.name, url: deletedFeed.url, sort: deletedIndex }),
                  })
                  await onRefresh()
                }
                catch {
                  toast.error('Failed to undo delete')
                }
              },
            },
          }
        : undefined)
    }
    catch {
      toast.error('Failed to delete feed')
    }
  }

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between border-b p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ring/10 text-sm font-bold text-ring">
            {profileKey.charAt(0).toUpperCase()}
          </span>
          <div>
            <h2 className="text-base font-semibold">Feeds</h2>
            <p className="text-sm text-muted-foreground">
              {localFeeds.length}
              {' '}
              feeds
            </p>
          </div>
        </div>
      </div>

      {/* Body */}
      <ScrollArea className="flex-1">
        <div className="p-6 max-w-3xl mx-auto space-y-6">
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

            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}

              onDragEnd={handleDragEnd}
            >
              <SortableContext items={localFeeds.map(f => f.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-0.5">
                  {localFeeds.map(feed => (
                    <SortableFeedItem
                      key={feed.id}
                      feed={feed}
                      editingId={editingId}
                      onEdit={f => setEditingId(f.id)}
                      onSave={handleEditFeed}
                      onCancelEdit={() => setEditingId(null)}
                      onDelete={handleDeleteFeed}
                      onClone={handleCloneFeed}
                    />
                  ))}
                  {localFeeds.length === 0 && !addingFeed && (
                    <p className="py-3 text-sm text-muted-foreground text-center">No feeds yet. Add your first feed.</p>
                  )}
                </div>
              </SortableContext>
            </DndContext>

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
    </>
  )
}

// ─── Page ───────────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [feeds, setFeeds] = useState<Feed[]>([])
  const [selectedProfileKey, setSelectedProfileKey] = useState<string | null>(null)
  const [activeView, setActiveView] = useState<ActiveView>({ type: 'general' })

  const fetchProfiles = useCallback(async () => {
    const r = await fetch('/api/profiles')
    const data: Profile[] = await r.json()
    setProfiles(data)
    setSelectedProfileKey(prev => (!prev && data.length > 0) ? data[0].key : prev)
  }, [])

  const fetchFeeds = useCallback(async () => {
    if (!selectedProfileKey)
      return
    const r = await fetch(`/api/feeds?p=${selectedProfileKey}`)
    const data: Feed[] = await r.json()
    setFeeds(data)
  }, [selectedProfileKey])

  useEffect(() => {
    fetchProfiles().catch(console.error)
  }, [fetchProfiles])

  useEffect(() => {
    fetchFeeds().catch(console.error)
  }, [fetchFeeds])

  const handleSelectProfile = (key: string) => {
    setSelectedProfileKey(key)
    setActiveView({ type: 'general' })
  }

  const selectedProfile = profiles.find(p => p.key === selectedProfileKey) ?? null
  const profileFeeds = feeds.filter(f => f.profileKey === selectedProfileKey)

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
            feeds={profileFeeds}
            activeView={activeView}
            onSelectGeneral={() => setActiveView({ type: 'general' })}
            onSelectFeeds={() => setActiveView({ type: 'feeds' })}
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
              />
            )
          : activeView.type === 'feeds' && selectedProfileKey
            ? (
                <FeedsDetail
                  profileKey={selectedProfileKey}
                  feeds={profileFeeds}
                  onRefresh={fetchFeeds}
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

    </div>
  )
}
