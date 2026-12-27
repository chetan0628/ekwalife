# Ekwalife — Role-Based Access Control (RBAC) Matrix

**Core Principle:** *Responders only see data needed for their assigned case.*

| Role | Submit Report / Track | Read Nearby Directory | View Offered Cases (Own Org) | Accept / Decline Offer (Own Org) | View Reporter `contact_phone` | Verify Orgs / Manage All Cases |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `public` | Yes | Yes (verified only) | No | No | No | No |
| `volunteer` | Yes | Yes | No | No | No | No |
| `rescuer` | Yes | Yes | Yes (minimal summary) | Yes | Only after **accepted** | No |
| `ambulance_operator` | Yes | Yes | Yes (minimal summary) | Yes | Only after **accepted** | No |
| `vet_hospital` | Yes | Yes | Yes (minimal summary) | Yes | Only after **accepted** | No |
| `ngo_rep` | Yes | Yes | Yes (minimal summary) | Yes | Only after **accepted** | No |
| `city_coordinator` | Yes | Yes | City-scoped | Escalation only | Audited only | Yes (city-scoped) |
| `super_admin` | Yes | Yes | All (audited) | Audited only | Audited only | Yes |
