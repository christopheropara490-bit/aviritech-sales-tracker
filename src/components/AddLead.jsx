import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export default function AddLead({ onCreated }) {
  const [orgTypes, setOrgTypes] = useState([])
  const [products, setProducts] = useState([])
  const [branches, setBranches] = useState([])
  const [officers, setOfficers] = useState([])

  const [orgName, setOrgName] = useState('')
  const [orgTypeId, setOrgTypeId] = useState('')
  const [branchId, setBranchId] = useState('')
  const [officerId, setOfficerId] = useState('')
  const [selectedProductIds, setSelectedProductIds] = useState([])

  const [loadingLookups, setLoadingLookups] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  useEffect(() => {
    async function loadLookups() {
      setLoadingLookups(true)
      setError(null)

      const [orgTypesRes, productsRes, branchesRes, officersRes] = await Promise.all([
        supabase.from('organization_types').select('id, name').order('name'),
        supabase.from('products').select('id, name, category').eq('active', true).order('name'),
        supabase.from('branches').select('id, name').order('name'),
        supabase
          .from('profiles')
          .select('id, full_name, department, system_role, branch_id')
          .in('system_role', ['contributor', 'branch_lead'])
          .order('full_name'),
      ])

      const firstError =
        orgTypesRes.error || productsRes.error || branchesRes.error || officersRes.error
      if (firstError) {
        setError(firstError.message)
        setLoadingLookups(false)
        return
      }

      setOrgTypes(orgTypesRes.data)
      setProducts(productsRes.data)
      setBranches(branchesRes.data)
      setOfficers(officersRes.data)
      setLoadingLookups(false)
    }

    loadLookups()
  }, [])

  // Only show officers belonging to the selected branch, once a branch is picked.
  const filteredOfficers = useMemo(() => {
    if (!branchId) return officers
    return officers.filter((o) => o.branch_id === branchId)
  }, [officers, branchId])

  function toggleProduct(productId) {
    setSelectedProductIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    )
  }

  function resetForm() {
    setOrgName('')
    setOrgTypeId('')
    setBranchId('')
    setOfficerId('')
    setSelectedProductIds([])
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setSuccessMessage(null)

    if (!orgName.trim() || !orgTypeId || !branchId || !officerId || selectedProductIds.length === 0) {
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

    // Step 2: create the deal
    const { data: deal, error: dealError } = await supabase
      .from('deals')
      .insert({
        organization_id: org.id,
        branch_id: branchId,
        primary_officer_id: officerId,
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
          onChange={(e) => {
            setBranchId(e.target.value)
            setOfficerId('') // reset officer since it's filtered by branch
          }}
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

      <label>
        Sales officer
        <select
          value={officerId}
          onChange={(e) => setOfficerId(e.target.value)}
          style={{ display: 'block', width: '100%' }}
          disabled={!branchId}
        >
          <option value="">{branchId ? 'Select an officer…' : 'Select a branch first'}</option>
          {filteredOfficers.map((o) => (
            <option key={o.id} value={o.id}>
              {o.full_name}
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
