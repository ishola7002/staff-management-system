import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabaseClient.js'
import { useColleges } from '../../hooks/useColleges.js'

function Register() {
  const { colleges } = useColleges()
  const navigate = useNavigate()

  const [staffType, setStaffType] = useState('teaching')
  const [title, setTitle] = useState('')
  const [surname, setSurname] = useState('')
  const [firstName, setFirstName] = useState('')
  const [otherNames, setOtherNames] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  // Teaching staff pick either a college or a teaching unit, stored as
  // "college:<id>" or "unit:<id>"
  const [placement, setPlacement] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [departments, setDepartments] = useState([])
  const [units, setUnits] = useState([])
  const [unitId, setUnitId] = useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const teachingCollegeId = placement.startsWith('college:') ? placement.slice(8) : ''
  const teachingUnitId = placement.startsWith('unit:') ? placement.slice(5) : ''

  const teachingUnits = units.filter((u) => u.category === 'teaching')
  const nonTeachingUnits = units.filter((u) => u.category !== 'teaching')

  useEffect(() => {
    async function loadUnits() {
      const { data } = await supabase
        .from('units')
        .select('*')
        .order('sort_order')
        .order('name')
      setUnits(data || [])
    }
    loadUnits()
  }, [])

  useEffect(() => {
    async function loadDepartments() {
      if (!teachingCollegeId) {
        setDepartments([])
        return
      }
      const { data } = await supabase
        .from('departments')
        .select('*')
        .eq('college_id', teachingCollegeId)
        .order('name')
      setDepartments(data || [])
    }
    loadDepartments()
  }, [teachingCollegeId])

  function changeStaffType(type) {
    if (type === staffType) return
    setStaffType(type)
    setPlacement('')
    setDepartmentId('')
    setUnitId('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)

    if (!email.trim().toLowerCase().endsWith('@funato.edu.ng')) {
      setError('Registration is limited to official FUNATO email addresses (@funato.edu.ng).')
      return
    }

    const collegeIdValue = staffType === 'teaching' ? (teachingCollegeId || null) : null
    const departmentIdValue = staffType === 'teaching' && teachingCollegeId ? (departmentId || null) : null
    const unitIdValue = staffType === 'teaching' ? (teachingUnitId || null) : (unitId || null)

    setLoading(true)

    const { error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          title,
          staff_type: staffType,
          surname,
          first_name: firstName,
          other_names: otherNames,
          college_id: collegeIdValue,
          department_id: departmentIdValue,
          unit_id: unitIdValue,
        },
      },
    })

    if (signUpError) {
      setError(signUpError.message)
      setLoading(false)
      return
    }

    // Auto-login after successful signup
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    if (signInError) {
      setError(signInError.message)
      setLoading(false)
      return
    }

    // We now have a session, so create the staff_profiles row here.
    // (Login.jsx only does this on a first login, which auto-login skips.)
    const newUser = signInData.user

    const { data: existingProfile } = await supabase
      .from('staff_profiles')
      .select('id')
      .eq('auth_user_id', newUser.id)
      .maybeSingle()

    if (!existingProfile) {
      const { error: profileError } = await supabase.from('staff_profiles').insert({
        auth_user_id: newUser.id,
        title,
        staff_type: staffType,
        surname,
        first_name: firstName,
        other_names: otherNames,
        college_id: collegeIdValue,
        department_id: departmentIdValue,
        unit_id: unitIdValue,
      })

      if (profileError) {
        setError(`Your account was created, but saving your details failed: ${profileError.message}`)
        setLoading(false)
        return
      }
    }

    navigate('/staff/profile')
    setLoading(false)
  }

  return (
    <div className="max-w-md mx-auto">
      <h1 className="text-funato-brown text-2xl font-bold mb-6">Staff Registration</h1>

      <div className="flex gap-3 mb-6">
        <button
          type="button"
          onClick={() => changeStaffType('teaching')}
          className={`flex-1 py-2 rounded-md font-medium border ${
            staffType === 'teaching'
              ? 'bg-funato-brown text-funato-cream border-funato-brown'
              : 'bg-white text-funato-brown-dark border-funato-brown-light'
          }`}
        >
          Teaching Staff
        </button>
        <button
          type="button"
          onClick={() => changeStaffType('non_teaching')}
          className={`flex-1 py-2 rounded-md font-medium border ${
            staffType === 'non_teaching'
              ? 'bg-funato-brown text-funato-cream border-funato-brown'
              : 'bg-white text-funato-brown-dark border-funato-brown-light'
          }`}
        >
          Non-Teaching Staff
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm text-funato-brown-dark mb-1">Title</label>
          <select
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full border border-funato-brown-light rounded-md px-3 py-2"
          >
            <option value="" disabled>Select title</option>
            <option value="Prof.">Prof.</option>
            <option value="PhD">PhD</option>
            <option value="Mr.">Mr.</option>
            <option value="Mrs.">Mrs.</option>
          </select>
        </div>

        <div>
          <label className="block text-sm text-funato-brown-dark mb-1">Surname</label>
          <input
            required
            value={surname}
            onChange={(e) => setSurname(e.target.value)}
            className="w-full border border-funato-brown-light rounded-md px-3 py-2"
          />
        </div>

        <div>
          <label className="block text-sm text-funato-brown-dark mb-1">First Name</label>
          <input
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            className="w-full border border-funato-brown-light rounded-md px-3 py-2"
          />
        </div>

        <div>
          <label className="block text-sm text-funato-brown-dark mb-1">Other Names (optional)</label>
          <input
            value={otherNames}
            onChange={(e) => setOtherNames(e.target.value)}
            className="w-full border border-funato-brown-light rounded-md px-3 py-2"
          />
        </div>

        {staffType === 'teaching' ? (
          <>
            <div>
              <label className="block text-sm text-funato-brown-dark mb-1">College / Unit</label>
              <select
                required
                value={placement}
                onChange={(e) => { setPlacement(e.target.value); setDepartmentId('') }}
                className="w-full border border-funato-brown-light rounded-md px-3 py-2"
              >
                <option value="">Select your college or unit</option>
                <optgroup label="Colleges">
                  {colleges.map((c) => (
                    <option key={c.id} value={`college:${c.id}`}>{c.name}</option>
                  ))}
                </optgroup>
                {teachingUnits.length > 0 && (
                  <optgroup label="Units">
                    {teachingUnits.map((u) => (
                      <option key={u.id} value={`unit:${u.id}`}>{u.name}</option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
            {teachingCollegeId && (
              <div>
                <label className="block text-sm text-funato-brown-dark mb-1">Department</label>
                <select
                  required
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="w-full border border-funato-brown-light rounded-md px-3 py-2"
                >
                  <option value="">Select a department</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
            )}
          </>
        ) : (
          <div>
            <label className="block text-sm text-funato-brown-dark mb-1">Unit</label>
            <select
              required
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              className="w-full border border-funato-brown-light rounded-md px-3 py-2"
            >
              <option value="">Select a unit</option>
              {nonTeachingUnits.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
        )}

        <div>
          <label className="block text-sm text-funato-brown-dark mb-1">Email</label>
          <input
            type="email"
            required
            placeholder="name@funato.edu.ng"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border border-funato-brown-light rounded-md px-3 py-2"
          />
        </div>

        <div>
          <label className="block text-sm text-funato-brown-dark mb-1">Password</label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border border-funato-brown-light rounded-md px-3 py-2"
          />
        </div>

        {error && <p className="text-red-600 text-sm">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-funato-brown text-funato-cream font-medium py-2 rounded-md hover:bg-funato-brown-dark transition disabled:opacity-50"
        >
          {loading ? 'Registering…' : 'Register'}
        </button>
      </form>

      <p className="text-sm text-funato-brown-dark mt-4 text-center">
        Already have an account? <Link to="/staff/login" className="underline">Log in</Link>
      </p>
    </div>
  )
}

export default Register