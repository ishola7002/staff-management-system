import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabaseClient.js'
import { useColleges } from '../../hooks/useColleges.js'
import { useProfileStatus } from '../../hooks/useProfileStatus.js'

function ProfileEditor() {
  const navigate = useNavigate()
  const { colleges } = useColleges()
  const { profile, latestVersion, loading: profileLoading } = useProfileStatus()

  const [staffType, setStaffType] = useState('teaching')
  const [departments, setDepartments] = useState([])
  const [units, setUnits] = useState([])
  const [designations, setDesignations] = useState([])

  // Teaching staff pick either a college or a teaching unit, stored as
  // "college:<id>" or "unit:<id>"
  const [placement, setPlacement] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [unitId, setUnitId] = useState('')
  const [designationId, setDesignationId] = useState('')
  const [phone, setPhone] = useState('')
  const [bio, setBio] = useState('')
  const [researchInterests, setResearchInterests] = useState('')
  const [publications, setPublications] = useState('')
  const [photoFile, setPhotoFile] = useState(null)
  const [cvFile, setCvFile] = useState(null)

  const [googleScholarUrl, setGoogleScholarUrl] = useState('')
  const [scopusUrl, setScopusUrl] = useState('')
  const [orcidUrl, setOrcidUrl] = useState('')
  const [linkedinUrl, setLinkedinUrl] = useState('')
  const [researchgateUrl, setResearchgateUrl] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(false)
  const [publishedId, setPublishedId] = useState(null)

  const teachingCollegeId = placement.startsWith('college:') ? placement.slice(8) : ''
  const teachingUnitId = placement.startsWith('unit:') ? placement.slice(5) : ''

  const teachingUnits = units.filter((u) => u.category === 'teaching')
  const nonTeachingUnits = units.filter((u) => u.category !== 'teaching')

  // Pre-fill staff type, placement and designation from the latest version
  useEffect(() => {
    const source = latestVersion || profile
    if (!source) return

    const type = source.staff_type || profile?.staff_type || 'teaching'
    setStaffType(type)
    setDesignationId(source.designation_id || '')

    if (type === 'teaching') {
      if (source.college_id) {
        setPlacement(`college:${source.college_id}`)
      } else if (source.unit_id) {
        setPlacement(`unit:${source.unit_id}`)
      } else {
        setPlacement('')
      }
      setUnitId('')
    } else {
      setUnitId(source.unit_id || '')
      setPlacement('')
    }
  }, [latestVersion, profile])

  useEffect(() => {
    if (latestVersion) {
      setPhone(latestVersion.phone || '')
      setBio(latestVersion.bio_qualifications || '')
      setResearchInterests(latestVersion.research_interests || '')
      setPublications(latestVersion.publications || '')
      setGoogleScholarUrl(latestVersion.google_scholar_url || '')
      setScopusUrl(latestVersion.scopus_url || '')
      setOrcidUrl(latestVersion.orcid_url || '')
      setLinkedinUrl(latestVersion.linkedin_url || '')
      setResearchgateUrl(latestVersion.researchgate_url || '')
    }
  }, [latestVersion])

  useEffect(() => {
    async function loadOptions() {
      const { data: unitData } = await supabase
        .from('units')
        .select('*')
        .order('sort_order')
        .order('name')
      setUnits(unitData || [])

      const { data: desigData } = await supabase
        .from('designations')
        .select('*')
        .eq('staff_type', staffType)
        .order('sort_order')
        .order('title')
      setDesignations(desigData || [])
    }
    loadOptions()
  }, [staffType])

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
      const list = data || []
      setDepartments(list)

      // Only restore the saved department if it belongs to the chosen college
      const savedDeptId = latestVersion?.department_id || profile?.department_id
      if (savedDeptId && list.some((d) => d.id === savedDeptId)) {
        setDepartmentId(savedDeptId)
      }
    }
    loadDepartments()
  }, [teachingCollegeId, latestVersion, profile])

  function changeStaffType(type) {
    if (type === staffType) return
    setStaffType(type)
    setPlacement('')
    setDepartmentId('')
    setUnitId('')
    setDesignationId('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSubmitting(true)
    setError(null)

    const { data: sessionData } = await supabase.auth.getSession()
    const user = sessionData.session?.user
    if (!user) {
      setError('You must be logged in.')
      setSubmitting(false)
      return
    }

    const userEmail = user.email

    const structure = {
      staff_type: staffType,
      college_id: staffType === 'teaching' ? (teachingCollegeId || null) : null,
      department_id: staffType === 'teaching' && teachingCollegeId ? (departmentId || null) : null,
      unit_id: staffType === 'teaching' ? (teachingUnitId || null) : (unitId || null),
      designation_id: designationId,
    }

    // 1. Create or update the staff_profiles row. With no admin approval,
    //    this is the live structure, so it is updated on every save.
    let staffProfileId = profile?.id

    if (!staffProfileId) {
      const { data: newProfile, error: profileError } = await supabase
        .from('staff_profiles')
        .insert({ auth_user_id: user.id, ...structure })
        .select()
        .single()

      if (profileError) {
        setError(profileError.message)
        setSubmitting(false)
        return
      }
      staffProfileId = newProfile.id
    } else {
      const { error: updateError } = await supabase
        .from('staff_profiles')
        .update(structure)
        .eq('id', staffProfileId)

      if (updateError) {
        setError(updateError.message)
        setSubmitting(false)
        return
      }
    }

    // 2. Photo
    let photoUrl = latestVersion?.photo_url || null
    if (photoFile) {
      const filePath = `${user.id}/photo-${Date.now()}.${photoFile.name.split('.').pop()}`
      const { error: uploadError } = await supabase.storage
        .from('staff-photos')
        .upload(filePath, photoFile, { upsert: true })

      if (uploadError) {
        setError(uploadError.message)
        setSubmitting(false)
        return
      }
      const { data: urlData } = supabase.storage.from('staff-photos').getPublicUrl(filePath)
      photoUrl = urlData.publicUrl
    }

    // 3. CV
    let cvStoragePath = latestVersion?.cv_storage_path || null
    if (cvFile) {
      const cvPath = `${user.id}/cv-${Date.now()}.${cvFile.name.split('.').pop()}`
      const { error: cvUploadError } = await supabase.storage
        .from('staff-cvs')
        .upload(cvPath, cvFile, { upsert: true })

      if (cvUploadError) {
        setError(cvUploadError.message)
        setSubmitting(false)
        return
      }
      const { data: cvUrlData } = supabase.storage.from('staff-cvs').getPublicUrl(cvPath)
      cvStoragePath = cvUrlData.publicUrl
    }

    // Title comes first, so the public name reads "Prof. Surname First Other"
    const fullName = [profile?.title, profile?.surname, profile?.first_name, profile?.other_names]
      .filter(Boolean)
      .join(' ')

    // 4. Save the version as APPROVED, so it goes live straight away
    const now = new Date().toISOString()
    const { error: versionError } = await supabase.from('profile_versions').insert({
      staff_profile_id: staffProfileId,
      ...structure,
      full_name: fullName,
      email: userEmail,
      phone,
      bio_qualifications: bio,
      research_interests: staffType === 'teaching' ? researchInterests : null,
      publications: staffType === 'teaching' ? publications : null,
      photo_url: photoUrl,
      cv_storage_path: cvStoragePath,
      google_scholar_url: googleScholarUrl || null,
      scopus_url: scopusUrl || null,
      orcid_url: orcidUrl || null,
      linkedin_url: linkedinUrl || null,
      researchgate_url: researchgateUrl || null,
      status: 'approved',
      submitted_at: now,
      reviewed_at: now,
    })

    if (versionError) {
      setError(versionError.message)
      setSubmitting(false)
      return
    }

    setPublishedId(staffProfileId)
    setSuccess(true)
    setSubmitting(false)
  }

  if (profileLoading) return <p className="text-funato-brown-dark">Loading…</p>

  if (success) {
    return (
      <div className="max-w-xl mx-auto text-center">
        <h1 className="text-funato-brown text-2xl font-bold mb-3">Profile published</h1>
        <p className="text-funato-brown-dark">
          Your profile is now live on the FUNATO Staff Directory.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center mt-5">
          <Link
            to={`/staff/${publishedId}`}
            className="bg-funato-brown text-funato-cream font-medium py-2 px-4 rounded-md hover:bg-funato-brown-dark transition"
          >
            View my public profile
          </Link>
          <button
            onClick={() => navigate('/staff/dashboard')}
            className="bg-white border border-funato-brown-light text-funato-brown-dark font-medium py-2 px-4 rounded-md hover:border-funato-brown transition"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    )
  }

  const displayName = profile
    ? [profile.title, profile.surname, profile.first_name, profile.other_names].filter(Boolean).join(' ')
    : ''

  return (
    <div className="max-w-xl mx-auto">
      <h1 className="text-funato-brown text-2xl font-bold mb-1">Edit Your Profile</h1>
      {displayName && <p className="text-funato-brown-dark">{displayName}</p>}
      <p className="text-sm text-funato-brown-light mb-6">
        Changes go live on the public site as soon as you save.
      </p>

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
          <label className="block text-sm text-funato-brown-dark mb-1">Photo</label>
          <label className="flex items-center gap-3 cursor-pointer">
            <span className="bg-funato-brown text-funato-cream text-sm font-medium px-4 py-2 rounded-md hover:bg-funato-brown-dark transition">
              Choose Photo
            </span>
            <span className="text-sm text-funato-brown-dark truncate">
              {photoFile ? photoFile.name : latestVersion?.photo_url ? 'Current photo on file' : 'No photo selected'}
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setPhotoFile(e.target.files[0])}
              className="hidden"
            />
          </label>
        </div>

        <div>
          <label className="block text-sm text-funato-brown-dark mb-1">CV (optional, public)</label>
          <label className="flex items-center gap-3 cursor-pointer">
            <span className="bg-funato-brown text-funato-cream text-sm font-medium px-4 py-2 rounded-md hover:bg-funato-brown-dark transition">
              Choose CV
            </span>
            <span className="text-sm text-funato-brown-dark truncate">
              {cvFile ? cvFile.name : latestVersion?.cv_storage_path ? 'Current CV on file' : 'No file selected'}
            </span>
            <input
              type="file"
              accept=".pdf,.doc,.docx"
              onChange={(e) => setCvFile(e.target.files[0])}
              className="hidden"
            />
          </label>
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
          <label className="block text-sm text-funato-brown-dark mb-1">Designation</label>
          <select
            required
            value={designationId}
            onChange={(e) => setDesignationId(e.target.value)}
            className="w-full border border-funato-brown-light rounded-md px-3 py-2"
          >
            <option value="">Select a designation</option>
            {designations.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-sm text-funato-brown-dark mb-1">Phone (optional)</label>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full border border-funato-brown-light rounded-md px-3 py-2"
          />
        </div>

        <div>
          <label className="block text-sm text-funato-brown-dark mb-1">
            {staffType === 'teaching' ? 'Qualifications / Bio' : 'Role Description'}
          </label>
          <textarea
            rows={4}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full border border-funato-brown-light rounded-md px-3 py-2"
          />
        </div>

        {staffType === 'teaching' && (
          <div>
            <label className="block text-sm text-funato-brown-dark mb-1">Research Interests (optional)</label>
            <textarea
              rows={3}
              value={researchInterests}
              onChange={(e) => setResearchInterests(e.target.value)}
              className="w-full border border-funato-brown-light rounded-md px-3 py-2"
            />
          </div>
        )}

        <div className="border-t border-funato-brown-light pt-4">
          <p className="text-sm font-medium text-funato-brown-dark mb-3">Professional Links (all optional)</p>
          <div className="space-y-3">
            <input
              value={googleScholarUrl}
              onChange={(e) => setGoogleScholarUrl(e.target.value)}
              placeholder="Google Scholar URL"
              className="w-full border border-funato-brown-light rounded-md px-3 py-2 text-sm"
            />
            <input
              value={scopusUrl}
              onChange={(e) => setScopusUrl(e.target.value)}
              placeholder="Scopus URL"
              className="w-full border border-funato-brown-light rounded-md px-3 py-2 text-sm"
            />
            <input
              value={orcidUrl}
              onChange={(e) => setOrcidUrl(e.target.value)}
              placeholder="ORCID URL"
              className="w-full border border-funato-brown-light rounded-md px-3 py-2 text-sm"
            />
            <input
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              placeholder="LinkedIn URL"
              className="w-full border border-funato-brown-light rounded-md px-3 py-2 text-sm"
            />
            <input
              value={researchgateUrl}
              onChange={(e) => setResearchgateUrl(e.target.value)}
              placeholder="ResearchGate URL"
              className="w-full border border-funato-brown-light rounded-md px-3 py-2 text-sm"
            />
          </div>
        </div>

        {error && <p className="text-red-600 text-sm">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-funato-brown text-funato-cream font-medium py-2 rounded-md hover:bg-funato-brown-dark transition disabled:opacity-50"
        >
          {submitting ? 'Publishing…' : 'Publish Profile'}
        </button>
      </form>
    </div>
  )
}

export default ProfileEditor