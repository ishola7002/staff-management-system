import { useParams, Link } from 'react-router-dom'
import { useStaffProfile } from '../../hooks/useStaffProfile.js'

const linkFields = [
  { key: 'google_scholar_url', label: 'Google Scholar' },
  { key: 'scopus_url', label: 'Scopus' },
  { key: 'orcid_url', label: 'ORCID' },
  { key: 'linkedin_url', label: 'LinkedIn' },
  { key: 'researchgate_url', label: 'ResearchGate' },
]

function StaffProfile() {
  const { staffProfileId } = useParams()
  const { profile, version, loading, error } = useStaffProfile(staffProfileId)

  if (loading) return <p className="text-funato-brown-dark">Loading…</p>

  if (error || !profile || !version) {
    return (
      <div>
        <p className="text-funato-brown-dark">Profile not found or not yet approved.</p>
        <Link to="/" className="text-funato-brown underline">Back to Home</Link>
      </div>
    )
  }

  const isTeaching = profile.staff_type === 'teaching'
  // Teaching staff in a college have a department; teaching staff in a unit
  // (e.g. Library, General Studies) and all non-teaching staff have a unit.
  const hasDepartment = isTeaching && !!profile.department_id

  const backLink = hasDepartment
    ? `/departments/${profile.department_id}`
    : profile.unit_id
      ? `/units/${profile.unit_id}`
      : '/'

  const backLabel = hasDepartment
    ? profile.departments?.name
    : profile.units?.name || 'Home'

  const locationText = hasDepartment
    ? `${profile.departments?.name || ''}${profile.colleges?.name ? ', ' + profile.colleges.name : ''}`
    : profile.units?.name

  const activeLinks = linkFields.filter((f) => version[f.key])
  const hasPublicationsContent = version.publications || activeLinks.length > 0

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6">
      <Link to={backLink} className="text-sm text-funato-brown-dark hover:underline">
        ← Back to {backLabel}
      </Link>

      <div className="bg-white border border-funato-brown-light rounded-lg p-4 sm:p-6 mt-4">
        {/* Mobile: stack, Desktop: side-by-side */}
        <div className="flex flex-col md:flex-row gap-6 md:gap-8">
          {/* LEFT: Image */}
          <div className="flex-shrink-0 w-full md:w-56">
            {version.photo_url ? (
              <img
                src={version.photo_url}
                alt={version.full_name}
                className="w-full h-auto object-cover rounded-lg"
              />
            ) : (
              <div className="w-full aspect-square bg-funato-brown-light rounded-lg" />
            )}
          </div>

          {/* RIGHT: Content */}
          <div className="flex-1 min-w-0">
            <h1 className="font-serif-display text-funato-brown text-2xl sm:text-3xl font-bold break-words">{version.full_name}</h1>

            {profile.designations?.title && (
              <p className="text-funato-brown-dark font-medium text-base sm:text-lg mt-1">{profile.designations.title}</p>
            )}

            <p className="text-funato-brown-dark mt-2 text-sm sm:text-base">
              {locationText}
            </p>

            {version.email && (
              <p className="text-xs sm:text-sm text-funato-brown-light mt-2 break-all">{version.email}</p>
            )}

            {version.phone && (
              <p className="text-xs sm:text-sm text-funato-brown-light">{version.phone}</p>
            )}

            {version.bio_qualifications && (
              <div className="mt-6">
                <h2 className="text-funato-brown font-semibold mb-2 text-sm sm:text-base">
                  {isTeaching ? 'Qualifications' : 'Role'}
                </h2>
                <p className="text-funato-brown-dark whitespace-pre-line leading-relaxed text-sm sm:text-base">{version.bio_qualifications}</p>
              </div>
            )}

            {isTeaching && version.research_interests && (
              <div className="mt-4">
                <h2 className="text-funato-brown font-semibold mb-2 text-sm sm:text-base">Research Interests</h2>
                <p className="text-funato-brown-dark whitespace-pre-line leading-relaxed text-sm sm:text-base">{version.research_interests}</p>
              </div>
            )}

            {hasPublicationsContent && (
              <div className="mt-4">
                <h2 className="text-funato-brown font-semibold mb-2 text-sm sm:text-base">Professional Links</h2>

                {version.publications && (
                  <p className="text-funato-brown-dark whitespace-pre-line leading-relaxed mb-3 text-sm sm:text-base">{version.publications}</p>
                )}

                {activeLinks.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {activeLinks.map(function (f) {
                      return (
                        <a
                          key={f.key}
                          href={version[f.key]}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs bg-funato-cream text-funato-brown-dark px-2.5 sm:px-3 py-1.5 rounded-full border border-funato-brown-light hover:bg-funato-brown hover:text-funato-cream transition"
                        >
                          {f.label}
                        </a>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {version.cv_storage_path && (
              <div className="mt-4">
                <h2 className="text-funato-brown font-semibold mb-2 text-sm sm:text-base">CV</h2>
                <a
                  href={version.cv_storage_path}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-xs bg-funato-brown text-funato-cream px-2.5 sm:px-3 py-1.5 rounded-full hover:bg-funato-brown-dark transition"
                >
                  View CV
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default StaffProfile