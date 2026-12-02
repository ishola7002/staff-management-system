import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabaseClient.js'
import { useIsAdmin } from '../../hooks/useIsAdmin.js'

const manageLinks = [
  { to: '/admin/staff', label: 'Staff Management', hint: 'Activate or deactivate staff' },
  { to: '/admin/structure', label: 'Colleges & Departments', hint: 'Manage colleges, departments and HODs' },
  { to: '/admin/units', label: 'Units', hint: 'Add teaching and non-teaching units' },
  { to: '/admin/designations', label: 'Designations', hint: 'Job titles and their order' },
]

const reportLinks = [
  { to: '/admin/statistics', label: 'Statistics', hint: 'Charts and counts by college and unit' },
  { to: '/admin/export', label: 'Export Staff', hint: 'Download staff names as a CSV file' },
]

function StatCard({ value, label }) {
  return (
    <div className="bg-white border border-funato-brown-light rounded-lg p-4 sm:p-5">
      <p className="text-2xl sm:text-3xl font-bold text-funato-brown">{value}</p>
      <p className="text-xs sm:text-sm text-funato-brown-dark mt-1">{label}</p>
    </div>
  )
}

function LinkCard({ to, label, hint }) {
  return (
    <Link
      to={to}
      className="block bg-white border border-funato-brown-light rounded-lg p-4 hover:shadow-md hover:border-funato-brown transition"
    >
      <p className="text-funato-brown font-semibold">{label}</p>
      <p className="text-sm text-funato-brown-dark mt-1">{hint}</p>
    </Link>
  )
}

function AdminDashboard() {
  const navigate = useNavigate()
  const { isAdmin, loading: adminLoading } = useIsAdmin()
  const [stats, setStats] = useState({ total: 0, teaching: 0, nonTeaching: 0, units: 0 })

  useEffect(() => {
    if (adminLoading) return
    if (!isAdmin) {
      navigate('/admin/login')
      return
    }

    async function loadStats() {
      const [total, teaching, nonTeaching, units] = await Promise.all([
        supabase.from('staff_profiles').select('id', { count: 'exact', head: true }).eq('status', 'active'),
        supabase
          .from('staff_profiles')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'active')
          .eq('staff_type', 'teaching'),
        supabase
          .from('staff_profiles')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'active')
          .eq('staff_type', 'non_teaching'),
        supabase.from('units').select('id', { count: 'exact', head: true }),
      ])

      setStats({
        total: total.count || 0,
        teaching: teaching.count || 0,
        nonTeaching: nonTeaching.count || 0,
        units: units.count || 0,
      })
    }
    loadStats()
  }, [isAdmin, adminLoading, navigate])

  async function handleLogout() {
    await supabase.auth.signOut()
    navigate('/admin/login')
  }

  if (adminLoading) return <p className="text-funato-brown-dark">Loading…</p>

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-funato-brown text-2xl font-bold">Admin Dashboard</h1>
          <p className="text-sm text-funato-brown-dark">Manage the staff directory</p>
        </div>
        <button onClick={handleLogout} className="text-sm text-funato-brown-dark underline">
          Log Out
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-10">
        <StatCard value={stats.total} label="Active staff" />
        <StatCard value={stats.teaching} label="Teaching" />
        <StatCard value={stats.nonTeaching} label="Non-teaching" />
        <StatCard value={stats.units} label="Units" />
      </div>

      <h2 className="font-serif-display text-funato-brown text-xl font-semibold mb-3">Manage</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-10">
        {manageLinks.map((link) => (
          <LinkCard key={link.to} {...link} />
        ))}
      </div>

      <h2 className="font-serif-display text-funato-brown text-xl font-semibold mb-3">Reports</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {reportLinks.map((link) => (
          <LinkCard key={link.to} {...link} />
        ))}
      </div>
    </div>
  )
}

export default AdminDashboard