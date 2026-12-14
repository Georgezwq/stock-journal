'use client'
export type Profile = { id: string; name: string }
export default function ProfileSelect({ profiles, value, onChange }: { profiles: Profile[]; value: string; onChange: (id: string) => void }) { return <label className="inline-flex items-center gap-2 text-sm font-medium">查看人物<select value={value} onChange={event => onChange(event.target.value)} className="border rounded-lg px-3 py-2 text-base bg-white">{profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select></label> }
