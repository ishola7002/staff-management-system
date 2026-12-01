import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabaseClient.js'
import { useProfileStatus } from '../../hooks/useProfileStatus.js'

function Dashboard() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [placement, setPlacement] = useState('')
  const [designationTitle, setDesignationTitle] = useState('')
  const navigate = useNavigate()
  const { profile, latestVersion, loading: profileLoading } = useProfileStatus()

  useEffect(() => {
    async function loadUser() {
      const { data: sessionData } = await supabase.auth.getSession()
      const sessionUser = sessionData.session?.user
      if (!sessionUser) {
        navigate('/staff/login')
      } else {
        setUser(sessionUser)
      }
      setLoading(false)
    }
    loadUser()
  }, [navigate])

  useEffect(() => {
    async function loadLabels() {
      if (!profile) return

      const [dept, college, unit, designation] = await Promise.all([
        profile.department_id
          ? supabase.from('departments').select('name').eq('id', profile.department_id).maybeSingle()
          : Promise.resolve({ data: null }),
        profile.college_id
          ? supabase.from('colleges').select('name').eq('id', profile.college_id).maybeSingle()
          : Promise.resolve({ data: null }),
        profile.unit_id
          ? supabase.from('units').select('name').eq('id', profile.unit_id).maybeSingle()
          : Promise.resolve({ data: null }),
        profile.designation_id
          ? supabase.from('designations').select('title').eq('id', profile.designation_id).maybeSingle()
          : Promise.resolve({ data: null }),
      ])

      const parts = [dept.data?.name, college.data?.name, unit.data?.name].filter(Boolean)
      setPlacement(parts.join(', '))
      setDesignationTitle(designation.data?.title || '')
    }
    loadLabels()
  }, [profile])

  async function handleLogout() {
    await supabase.auth.signOut()
    navigate('/staff/login')
  }

  if (loading || profileLoading) return <p className="text-funato-brown-dark">Loading…</p>
  if (!user) return null

  const displayName = profile
    ? [profile.surname, profile.first_name, profile.other_names].filter(Boolean).join(' ')
    : null

  const isHidden = profile?.status === 'inactive'
  const isLive = !!latestVersion && !isHidden

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white border border-funato-brown-light rounded-lg p-6 mb-6 flex items-center gap-5">
        {latestVersion?.photo_url ? (
          <img
            src={latestVersion.photo_url}
            alt=""
            className="w-20 h-20 rounded-full object-cover flex-shrink-0"
          />
        ) : (
          <div className="w-20 h-20 rounded-full bg-funato-brown-light flex-shrink-0 flex items-center justify-center text-funato-cream font-serif-display text-2xl font-semibold">
            {(displayName || user.email)[0].toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <h1 className="font-serif-display text-funato-brown text-2xl font-bold break-words">
            {displayName || 'Welcome'}
          </h1>
          <p className="text-sm text-funato-brown-dark break-all">{user.email}</p>
          {(designationTitle || placement) && (
            <p className="text-sm text-funato-brown-dark mt-1">
              {[designationTitle, placement].filter(Boolean).join(' · ')}
            </p>
          )}
          {isLive && (
            <span className="inline-block mt-2 px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
              Live on the directory
            </span>
          )}
          {isHidden && (
            <span className="inline-block mt-2 px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
              Hidden from the directory
            </span>
          )}
          {!latestVersion && (
            <span className="inline-block mt-2 px-3 py-1 rounded-full text-xs font-medium bg-gray-200 text-gray-700">
              No profile published yet
            </span>
          )}
        </div>
      </div>

      {isHidden && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <p className="text-sm text-red-700">
            Your profile has been deactivated, so it is not shown on the public directory.
            Please contact the administrator to have it reactivated.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link
          to="/staff/profile"
          className="bg-funato-brown text-funato-cream rounded-lg p-5 hover:bg-funato-brown-dark transition text-center"
        >
          <p className="font-semibold">
            {latestVersion ? 'Edit Profile' : 'Create Profile'}
          </p>
        </Link>
        {profile && latestVersion && !isHidden ? (
          <Link
            to={`/staff/${profile.id}`}
            className="bg-white border border-funato-brown-light text-funato-brown-dark rounded-lg p-5 hover:shadow-md hover:border-funato-brown transition text-center"
          >
            <p className="font-semibold">View Public Profile</p>
          </Link>
        ) : (
          <div className="bg-gray-50 border border-gray-200 text-gray-400 rounded-lg p-5 text-center">
            <p className="font-semibold">View Public Profile</p>
          </div>
        )}
        <button
          onClick={handleLogout}
          className="bg-white border border-funato-brown-light text-funato-brown-dark rounded-lg p-5 hover:shadow-md hover:border-funato-brown transition text-center"
        >
          <p className="font-semibold">Log Out</p>
        </button>
      </div>
    </div>
  )
}

export default Dashboard