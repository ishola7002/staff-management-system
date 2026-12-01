import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabaseClient.js'
import { useIsAdmin } from '../../hooks/useIsAdmin.js'

const HEADERS = ['Name', 'Designation', 'Staff Type', 'Location', 'Email', 'Phone']

function escapeCsv(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`
}

function buildCsv(rows) {
  const lines = [HEADERS, ...rows].map((row) => row.map(escapeCsv).join(','))
  // The BOM makes Excel read accented names correctly
  return '\uFEFF' + lines.join('\r\n')
}

function downloadCsv(filename, csv) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

// filter is "all", "college:<id>", "department:<id>" or "unit:<id>"
function matchesFilter(person, filter) {
  if (filter === 'all') return true
  const [kind, id] = filter.split(':')
  if (kind === 'college') return person.collegeId === id
  if (kind === 'department') return person.departmentId === id
  if (kind === 'unit') return person.unitId === id
  return false
}

function StaffExport() {
  const navigate = useNavigate()
  const { isAdmin, loading: adminLoading } = useIsAdmin()

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [colleges, setColleges] = useState([])
  const [departments, setDepartments] = useState([])
  const [units, setUnits] = useState([])
  const [people, setPeople] = useState([])
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    if (adminLoading) return
    if (!isAdmin) {
      navigate('/admin/login')
      return
    }
    loadData()
  }, [isAdmin, adminLoading, navigate])

  async function loadData() {
    setLoading(true)
    setError(null)

    const [collegeRes, deptRes, unitRes, staffRes, versionRes] = await Promise.all([
      supabase.from('colleges').select('id, name').order('name'),
      supabase.from('departments').select('id, name, college_id').order('name'),
      supabase.from('units').select('id, name, category').order('sort_order').order('name'),
      supabase
        .from('staff_profiles')
        .select('id, staff_type, title, surname, first_name, other_names, college_id, department_id, unit_id, designations(title)')
        .eq('status', 'active'),
      supabase
        .from('profile_versions')
        .select('staff_profile_id, full_name, email, phone, created_at')
        .eq('status', 'approved')
        .order('created_at', { ascending: false }),
    ])

    const failed = [collegeRes, deptRes, unitRes, staffRes, versionRes].find((r) => r.error)
    if (failed) {
      setError(failed.error.message)
      setLoading(false)
      return
    }

    const collegeList = collegeRes.data || []
    const departmentList = deptRes.data || []
    const unitList = unitRes.data || []

    const collegeNameById = Object.fromEntries(collegeList.map((c) => [c.id, c.name]))
    const departmentById = Object.fromEntries(departmentList.map((d) => [d.id, d]))
    const unitNameById = Object.fromEntries(unitList.map((u) => [u.id, u.name]))

    // Keep only the newest approved version per staff profile
    const latestVersion = {}
    for (const v of versionRes.data || []) {
      if (!latestVersion[v.staff_profile_id]) latestVersion[v.staff_profile_id] = v
    }

    const built = (staffRes.data || []).map((s) => {
      const version = latestVersion[s.id]
      const dept = s.department_id ? departmentById[s.department_id] : null

      let location = ''
      if (dept) {
        location = `${dept.name}${collegeNameById[dept.college_id] ? ', ' + collegeNameById[dept.college_id] : ''}`
      } else if (s.unit_id) {
        location = unitNameById[s.unit_id] || ''
      } else if (s.college_id) {
        location = collegeNameById[s.college_id] || ''
      }

      return {
        id: s.id,
        name: version?.full_name || [s.title, s.surname, s.first_name, s.other_names].filter(Boolean).join(' '),
        designation: s.designations?.title || '',
        staffType: s.staff_type,
        location,
        email: version?.email || '',
        phone: version?.phone || '',
        collegeId: s.college_id,
        departmentId: s.department_id,
        unitId: s.unit_id,
      }
    })

    setColleges(collegeList)
    setDepartments(departmentList)
    setUnits(unitList)
    setPeople(built)
    setLoading(false)
  }

  if (adminLoading || loading) return <p className="text-funato-brown-dark">Loading…</p>

  const collegeNameById = Object.fromEntries(colleges.map((c) => [c.id, c.name]))
  const filtered = people
    .filter((p) => matchesFilter(p, filter))
    .sort((a, b) => a.name.localeCompare(b.name))

  function labelFor(value) {
    if (value === 'all') return 'all-staff'
    const [kind, id] = value.split(':')
    if (kind === 'college') return collegeNameById[id]
    if (kind === 'department') return departments.find((d) => d.id === id)?.name
    if (kind === 'unit') return units.find((u) => u.id === id)?.name
    return 'staff'
  }

  function handleExport() {
    const rows = filtered.map((p) => [
      p.name,
      p.designation,
      p.staffType === 'teaching' ? 'Teaching' : 'Non-Teaching',
      p.location,
      p.email,
      p.phone,
    ])
    const slug = labelFor(filter).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    downloadCsv(`staff-${slug}.csv`, buildCsv(rows))
  }

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-funato-brown text-2xl font-bold mb-6">Export Staff</h1>

      {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="flex-1 border border-funato-brown-light rounded-md px-3 py-2"
        >
          <option value="all">All staff</option>
          <optgroup label="Colleges">
            {colleges.map((c) => (
              <option key={c.id} value={`college:${c.id}`}>{c.name}</option>
            ))}
          </optgroup>
          <optgroup label="Departments">
            {departments.map((d) => (
              <option key={d.id} value={`department:${d.id}`}>
                {d.name} ({collegeNameById[d.college_id]})
              </option>
            ))}
          </optgroup>
          <optgroup label="Units">
            {units.map((u) => (
              <option key={u.id} value={`unit:${u.id}`}>{u.name}</option>
            ))}
          </optgroup>
        </select>

        <button
          onClick={handleExport}
          disabled={filtered.length === 0}
          className="bg-funato-brown text-funato-cream font-medium px-4 py-2 rounded-md hover:bg-funato-brown-dark transition disabled:opacity-50"
        >
          Download CSV
        </button>
      </div>

      <p className="text-sm text-funato-brown-dark mb-3">
        {filtered.length} {filtered.length === 1 ? 'staff member' : 'staff members'} match this filter
      </p>

      <div className="bg-white border border-funato-brown-light rounded-lg divide-y divide-funato-brown-light max-h-[60vh] overflow-y-auto">
        {filtered.length === 0 ? (
          <p className="p-4 text-sm text-funato-brown-light">No active staff in this selection.</p>
        ) : (
          filtered.map((p) => (
            <div key={p.id} className="px-4 py-3">
              <p className="text-funato-brown font-semibold break-words">{p.name}</p>
              <p className="text-sm text-funato-brown-dark break-words">
                {[p.designation, p.location].filter(Boolean).join(' · ')}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

export default StaffExport