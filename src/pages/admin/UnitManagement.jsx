import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabaseClient.js'
import { useIsAdmin } from '../../hooks/useIsAdmin.js'

function UnitManagement() {
  const navigate = useNavigate()
  const { isAdmin, loading: adminLoading } = useIsAdmin()
  const [units, setUnits] = useState([])
  const [loading, setLoading] = useState(true)
  const [newUnitName, setNewUnitName] = useState('')
  const [newUnitCategory, setNewUnitCategory] = useState('non_teaching')
  const [error, setError] = useState(null)

  useEffect(() => {
    if (adminLoading) return
    if (!isAdmin) {
      navigate('/admin/login')
      return
    }
    loadUnits()
  }, [isAdmin, adminLoading, navigate])

  async function loadUnits() {
    setLoading(true)
    const { data, error: loadError } = await supabase
      .from('units')
      .select('*')
      .order('sort_order')
      .order('name')
    if (loadError) setError(loadError.message)
    setUnits(data || [])
    setLoading(false)
  }

  async function handleAdd(e) {
    e.preventDefault()
    setError(null)
    if (!newUnitName.trim()) return

    const { error: insertError } = await supabase
      .from('units')
      .insert({ name: newUnitName.trim(), category: newUnitCategory })

    if (insertError) {
      setError(insertError.message)
    } else {
      setNewUnitName('')
      loadUnits()
    }
  }

  async function handleToggleCategory(unit) {
    const next = unit.category === 'teaching' ? 'non_teaching' : 'teaching'
    const label = next === 'teaching' ? 'Teaching' : 'Non-Teaching'
    if (!confirm(`Move "${unit.name}" to ${label}? Staff already placed here keep their current staff type.`)) return

    setError(null)
    const { error: updateError } = await supabase
      .from('units')
      .update({ category: next })
      .eq('id', unit.id)

    if (updateError) {
      setError(updateError.message)
    } else {
      loadUnits()
    }
  }

  async function handleDelete(unit) {
    if (!confirm(`Delete "${unit.name}"? Any staff placed in it will be left without a unit.`)) return
    setError(null)
    const { error: deleteError } = await supabase.from('units').delete().eq('id', unit.id)
    if (deleteError) {
      setError(deleteError.message)
    } else {
      loadUnits()
    }
  }

  const teachingUnits = units.filter((u) => u.category === 'teaching')
  const nonTeachingUnits = units.filter((u) => u.category !== 'teaching')

  function renderUnit(unit) {
    return (
      <li
        key={unit.id}
        className="flex justify-between items-center gap-3 bg-white border border-funato-brown-light rounded-md px-4 py-3"
      >
        <span className="text-funato-brown-dark font-medium break-words">{unit.name}</span>
        <div className="flex items-center gap-4 flex-shrink-0">
          <button
            onClick={() => handleToggleCategory(unit)}
            className="text-funato-brown-dark text-sm hover:underline"
          >
            {unit.category === 'teaching' ? 'Make non-teaching' : 'Make teaching'}
          </button>
          <button
            onClick={() => handleDelete(unit)}
            className="text-red-600 text-sm hover:underline"
          >
            Delete
          </button>
        </div>
      </li>
    )
  }

  if (adminLoading || loading) return <p className="text-funato-brown-dark">Loading…</p>

  return (
    <div className="max-w-xl mx-auto">
      <h1 className="text-funato-brown text-2xl font-bold mb-6">Units</h1>

      {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

      <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2 mb-8">
        <input
          value={newUnitName}
          onChange={(e) => setNewUnitName(e.target.value)}
          placeholder="New unit name"
          className="flex-1 border border-funato-brown-light rounded-md px-3 py-2"
        />
        <select
          value={newUnitCategory}
          onChange={(e) => setNewUnitCategory(e.target.value)}
          className="border border-funato-brown-light rounded-md px-3 py-2"
        >
          <option value="teaching">Teaching</option>
          <option value="non_teaching">Non-Teaching</option>
        </select>
        <button
          type="submit"
          className="bg-funato-brown text-funato-cream font-medium px-4 py-2 rounded-md hover:bg-funato-brown-dark transition"
        >
          Add Unit
        </button>
      </form>

      <h2 className="text-funato-brown-dark font-semibold mb-2">Teaching units</h2>
      {teachingUnits.length === 0 ? (
        <p className="text-sm text-funato-brown-light mb-6">None yet.</p>
      ) : (
        <ul className="space-y-2 mb-6">{teachingUnits.map(renderUnit)}</ul>
      )}

      <h2 className="text-funato-brown-dark font-semibold mb-2">Non-teaching units</h2>
      {nonTeachingUnits.length === 0 ? (
        <p className="text-sm text-funato-brown-light">None yet.</p>
      ) : (
        <ul className="space-y-2">{nonTeachingUnits.map(renderUnit)}</ul>
      )}
    </div>
  )
}

export default UnitManagement