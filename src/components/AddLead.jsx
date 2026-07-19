import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export default function AddLead({ profile, onCreated }) {
  const [orgTypes, setOrgTypes] = useState([])
  const [products, setProducts] = useState([])
  const [branches, setBranches] = useState([])

  const [orgName, setOrgName] = useState('')
  const [orgTypeId, setOrgTypeId] = useState('')
  const [branchId, setBranchId] = useState(profile?.branch_id ?? '')
  const [selectedProductIds, setSelectedProductIds] = useState([])

  const [loadingLookups, setLoadingLookups] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)
  const [lookupWarning, setLookupWarning] = useState(null)

  useEffect(() => {
    async function loadLookups() {
      setLoadingLookups(true)
      setError(null)

      const [orgTypesRes, productsRes, branchesRes] = await Promise.all([
        supabase.from('organization_types').select('id, name').order('name'),
        supabase.from('products').select('id, name, category').eq('active', true).order('name'),
        supabase.from('branches').select('id, name').order('name'),
      ])

      const firstError = orgTypesRes.error || productsRes.error || branchesRes.error
      if (firstError) {
        setError(firstError.message)
        setLoadingLookups(false)
        return
      }

      setOrgTypes(orgTypesRes.data)
      setProducts(productsRes.data)
      setBranches(branchesRes.data)

      // A 200 response with zero rows usually means RLS is blocking the anon
      // key rather than the table actually being empty — surface it clearly.
      const empty = []
      if (orgTypesRes.data.length === 0) empty.push('organization types')
      if (productsRes.data.length === 0) empty.push('products')
      if (branchesRes.data.length === 0) empty.push('branches')
      if (empty.length > 0) {
        setLookupWarning(
          `No ${empty.join(', ')} loaded. If you know these tables have data, check Row Level Security policies on them.`
        )
      }

      setLoadingLookups(false)
    }

    loadLookups()
  }, [])

  function toggleProduct(productId) {
    setSelectedProductIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    )
  }

  function resetForm() {
    setOrgName('')
    setOrgTypeId('')
    setBranchId(profile?.branch_id ?? '')
    setSelectedProductIds([])
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setSuccessMessage(null)

    if (!profile?.id) {
      setError('No logged-in profile found — please log out and back in.')
      return
    }

    if (!orgName.trim() || !orgTypeId || !branchId || selectedProductIds.length === 0) {
      setError('Please fill in every field and select at least one product.')
      return
    }

    setSubmitting(true)

    // Step 1: create the organization
    const { data: org, error: orgError } = await supabase
      .from('organizations')
      .insert({ name: orgName.trim(), org_type_id: orgTypeId, branch_id: branchId })
      .select('id')
      .single()

    if (orgError) {
      setError(`Could not create organization: ${orgError.message}`)
      setSubmitting(false)
      return
    }

    // Step 2: create the deal — officer is the logged-in user, not a manual pick
    const { data: deal, error: dealError } = await supabase
      .from('deals')
      .insert({
        organization_id: org.id,
        branch_id: branchId,
        primary_officer_id: profile.id,
        stage: 'new',
      })
      .select('id')
      .single()

    if (dealError) {
      // Best-effort cleanup so we don't leave an orphaned organization behind.
      await supabase.from('organizations').delete().eq('id', org.id)
      setError(`Could not create deal: ${dealError.message}`)
      setSubmitting(false)
      return
    }

    // Step 3: link selected products
    const dealProductRows = selectedProductIds.map((productId) => ({
      deal_id: deal.id,
      product_id: productId,
    }))
    const { error: productsLinkError } = await supabase.from('deal_products').insert(dealProductRows)

    if (productsLinkError) {
      // Best-effort cleanup of the deal + org if product linking fails.
      await supabase.from('deals').delete().eq('id', deal.id)
      await supabase.from('organizations').delete().eq('id', org.id)
      setError(`Could not link products: ${productsLinkError.message}`)
      setSubmitting(false)
      return
    }

    setSuccessMessage(`Lead "${orgName.trim()}" saved with stage "new".`)
    resetForm()
    setSubmitting(false)
    onCreated?.(deal.id)
  }

  if (loadingLookups) {
    return <p>Loading form…</p>
  }

  return (
    <form onSubmit={handleSubmit} style={{ maxWidth: 480, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <h2>Add Lead</h2>

      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      {lookupWarning && <p style={{ color: '#b45309' }}>⚠️ {lookupWarning}</p>}
      {successMessage && <p style={{ color: 'green' }}>{successMessage}</p>}

      <label>
        Organization name
        <input
          type="text"
          value={orgName}
          onChange={(e) => setOrgName(e.target.value)}
          placeholder="e.g. Greenwood Schools"
          style={{ display: 'block', width: '100%' }}
        />
      </label>

      <label>
        Organization type
        <select
          value={orgTypeId}
          onChange={(e) => setOrgTypeId(e.target.value)}
          style={{ display: 'block', width: '100%' }}
        >
          <option value="">Select a type…</option>
          {orgTypes.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>

      <label>
        Branch
        <select
          value={branchId}
          onChange={(e) => setBranchId(e.target.value)}
          style={{ display: 'block', width: '100%' }}
        >
          <option value="">Select a branch…</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>

      <fieldset style={{ border: '1px solid #ddd', borderRadius: 6, padding: '0.75rem' }}>
        <legend>Products</legend>
        {products.map((p) => (
          <label key={p.id} style={{ display: 'block' }}>
            <input
              type="checkbox"
              checked={selectedProductIds.includes(p.id)}
              onChange={() => toggleProduct(p.id)}
            />{' '}
            {p.name} {p.category ? `(${p.category})` : ''}
          </label>
        ))}
      </fieldset>

      <button type="submit" disabled={submitting}>
        {submitting ? 'Saving…' : 'Save Lead'}
      </button>
    </form>
  )
}
