import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { supabase } from '../../lib/supabaseClient.js'
import { useIsAdmin } from '../../hooks/useIsAdmin.js'

const BROWN = '#6b4226'
const LIGHT_BROWN = '#a97d5d'
const GRID = '#e5d5c5'

// Shorten long labels on the axis; the tooltip still shows the full name
function shortLabel(text, max = 26) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

function StaffStatistics() {
  const navigate = useNavigate()
  const { isAdmin, loading: adminLoading } = useIsAdmin()
  const [loading, setLoading] = useState(true)
  const [totalStaff, setTotalStaff] = useState(0)
  const [totalTeaching, setTotalTeaching] = useState(0)
  const [totalNonTeaching, setTotalNonTeaching] = useState(0)
  const [collegeStats, setCollegeStats] = useState([])
  const [unitStats, setUnitStats] = useState([])

  useEffect(() => {
    if (adminLoading) return
    if (!isAdmin) {
      navigate('/admin/login')
      return
    }
    loadStats()
  }, [isAdmin, adminLoading, navigate])

  async function loadStats() {
    setLoading(true)

    const { data: colleges } = await supabase.from('colleges').select('id, name').order('name')
    const { data: departments } = await supabase.from('departments').select('id, name, college_id').order('name')
    const { data: units } = await supabase.from('units').select('id, name').order('name')
    const { data: staff } = await supabase
      .from('staff_profiles')
      .select('staff_type, department_id, unit_id, status')
      .eq('status', 'active')

    const activeStaff = staff || []
    setTotalStaff(activeStaff.length)
    setTotalTeaching(activeStaff.filter((s) => s.staff_type === 'teaching').length)
    setTotalNonTeaching(activeStaff.filter((s) => s.staff_type === 'non_teaching').length)

    const deptCounts = {}
    for (const s of activeStaff) {
      if (s.department_id) {
        deptCounts[s.department_id] = (deptCounts[s.department_id] || 0) + 1
      }
    }

    const collegesWithData = (colleges || []).map((college) => {
      const collegeDepartments = (departments || []).filter((d) => d.college_id === college.id)
      const departmentBreakdown = collegeDepartments.map((d) => ({
        name: d.name,
        count: deptCounts[d.id] || 0,
      }))
      const collegeTotal = departmentBreakdown.reduce((sum, d) => sum + d.count, 0)
      return { name: college.name, total: collegeTotal, departments: departmentBreakdown }
    })
    setCollegeStats(collegesWithData)

    const unitCounts = {}
    for (const s of activeStaff) {
      if (s.unit_id) {
        unitCounts[s.unit_id] = (unitCounts[s.unit_id] || 0) + 1
      }
    }
    const unitsWithData = (units || []).map((u) => ({
      name: u.name,
      count: unitCounts[u.id] || 0,
    }))
    setUnitStats(unitsWithData)

    setLoading(false)
  }

  if (adminLoading || loading) return <p className="text-funato-brown-dark">Loading…</p>

  const collegeChartData = collegeStats.map((c) => ({ name: c.name, staff: c.total }))
  const staffTypeChartData = [
    { name: 'Teaching', count: totalTeaching },
    { name: 'Non-Teaching', count: totalNonTeaching },
  ]
  const unitChartData = unitStats.map((u) => ({ name: u.name, staff: u.count }))

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-funato-brown text-2xl font-bold mb-6">Staff Statistics</h1>

      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="bg-white border border-funato-brown-light rounded-lg p-5 text-center">
          <p className="text-3xl font-bold text-funato-brown">{totalStaff}</p>
          <p className="text-sm text-funato-brown-dark">Total Active Staff</p>
        </div>
        <div className="bg-white border border-funato-brown-light rounded-lg p-5 text-center">
          <p className="text-3xl font-bold text-funato-brown">{totalTeaching}</p>
          <p className="text-sm text-funato-brown-dark">Teaching</p>
        </div>
        <div className="bg-white border border-funato-brown-light rounded-lg p-5 text-center">
          <p className="text-3xl font-bold text-funato-brown">{totalNonTeaching}</p>
          <p className="text-sm text-funato-brown-dark">Non-Teaching</p>
        </div>
      </div>

      {/* Teaching vs non-teaching */}
      <h2 className="font-serif-display text-funato-brown text-xl font-semibold mb-4">Teaching vs Non-Teaching</h2>
      <div className="bg-white border border-funato-brown-light rounded-lg p-5 mb-8">
        <div style={{ width: '100%', height: 260 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={staffTypeChartData} margin={{ top: 20, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID} vertical={false} />
              <XAxis dataKey="name" stroke={BROWN} fontSize={13} tick={{ fill: BROWN }} />
              <YAxis allowDecimals={false} stroke={BROWN} fontSize={12} tick={{ fill: BROWN }} />
              <Tooltip />
              <Bar dataKey="count" fill={BROWN} radius={[4, 4, 0, 0]} name="Staff">
                <LabelList dataKey="count" position="top" fill={BROWN} fontSize={13} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Staff by college */}
      <h2 className="font-serif-display text-funato-brown text-xl font-semibold mb-4">Staff by College</h2>
      <div className="bg-white border border-funato-brown-light rounded-lg p-5 mb-8">
        <div style={{ width: '100%', height: Math.max(240, collegeChartData.length * 44) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={collegeChartData} layout="vertical" margin={{ top: 5, right: 40, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID} horizontal={false} />
              <XAxis type="number" allowDecimals={false} stroke={BROWN} fontSize={12} tick={{ fill: BROWN }} />
              <YAxis
                type="category"
                dataKey="name"
                width={170}
                stroke={BROWN}
                fontSize={11}
                tick={{ fill: BROWN }}
                tickFormatter={(v) => shortLabel(v)}
              />
              <Tooltip />
              <Bar dataKey="staff" fill={BROWN} radius={[0, 4, 4, 0]} name="Staff">
                <LabelList dataKey="staff" position="right" fill={BROWN} fontSize={12} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Staff by unit */}
      <h2 className="font-serif-display text-funato-brown text-xl font-semibold mb-4">Staff by Unit</h2>
      <div className="bg-white border border-funato-brown-light rounded-lg p-5 mb-8">
        <div style={{ width: '100%', height: Math.max(240, unitChartData.length * 44) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={unitChartData} layout="vertical" margin={{ top: 5, right: 40, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={GRID} horizontal={false} />
              <XAxis type="number" allowDecimals={false} stroke={BROWN} fontSize={12} tick={{ fill: BROWN }} />
              <YAxis
                type="category"
                dataKey="name"
                width={170}
                stroke={BROWN}
                fontSize={11}
                tick={{ fill: BROWN }}
                tickFormatter={(v) => shortLabel(v)}
              />
              <Tooltip />
              <Bar dataKey="staff" fill={LIGHT_BROWN} radius={[0, 4, 4, 0]} name="Staff">
                <LabelList dataKey="staff" position="right" fill={BROWN} fontSize={12} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Department breakdown */}
      <h2 className="font-serif-display text-funato-brown text-xl font-semibold mb-4">Departments</h2>
      <div className="space-y-4">
        {collegeStats.map((college) => (
          <div key={college.name} className="bg-white border border-funato-brown-light rounded-lg p-5">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-funato-brown font-semibold">{college.name}</h3>
              <span className="text-sm font-medium text-funato-brown-dark bg-funato-cream px-3 py-1 rounded-full">
                {college.total} staff
              </span>
            </div>
            <ul className="space-y-1">
              {college.departments.map((dept) => (
                <li key={dept.name} className="flex justify-between text-sm text-funato-brown-dark">
                  <span>{dept.name}</span>
                  <span className="font-medium">{dept.count}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}

export default StaffStatistics