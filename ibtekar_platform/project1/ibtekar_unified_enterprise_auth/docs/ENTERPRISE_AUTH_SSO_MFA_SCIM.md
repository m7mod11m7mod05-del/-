# Enterprise Authentication: SSO, MFA, SCIM, and Advanced RBAC

This patch adds an enterprise authentication layer on top of the existing MySQL/JWT/SaaS tenant model. It is designed to preserve current password login while enabling corporate identity requirements per tenant.

## Capabilities added

- OIDC/OAuth2 SSO provider configuration per tenant, including PKCE, state/nonce, optional JWKS-backed ID token verification, userinfo lookup, and JIT provisioning.
- SAML SSO initiation and ACS endpoint with RelayState handling. In production, SAML assertion signatures should be verified by a trusted SAML gateway/proxy and forwarded with `SAML_VERIFIED_HEADER=true`.
- MFA through TOTP authenticator apps and email OTP fallback when a tenant requires MFA before users have enrolled TOTP.
- SCIM 2.0 user provisioning with tenant-scoped bearer tokens hashed at rest.
- Advanced RBAC through external group mappings to tenant roles, application roles, and explicit permissions.
- Session claims now include tenant, tenant list, roles, permissions, authentication method references (`amr`), and MFA verification status.

## New backend tables

Migration `migrations/mysql/008_enterprise_auth_sso_mfa_scim.sql` creates:

- `enterprise_identity_providers`
- `enterprise_sso_states`
- `enterprise_sso_identities`
- `enterprise_mfa_factors`
- `enterprise_mfa_challenges`
- `enterprise_scim_tokens`
- `enterprise_role_bindings`
- `enterprise_role_assignments`
- `enterprise_auth_audit`

The runtime schema guard in `server/security/enterprise-auth.js` also creates or updates these structures to keep deployments resilient.

## Environment variables

Set these in production:

```env
ENTERPRISE_AUTH_ENCRYPTION_KEY=replace-with-a-strong-random-secret
API_PUBLIC_URL=https://your-domain.example/api
APP_ORIGIN=https://your-domain.example
JWT_TTL_SECONDS=604800
MFA_CHALLENGE_TTL_MINUTES=10
SAML_VERIFIED_HEADER=x-saml-assertion-verified
```

`ENTERPRISE_AUTH_ENCRYPTION_KEY` protects client secrets and TOTP secrets with AES-GCM. Do not rotate it without a planned re-encryption process.

## Admin API

All enterprise admin routes require an authenticated enterprise security administrator: `owner`, `admin`, or `security_admin`.

- `GET /enterprise/auth/config` returns policy, IdPs, MFA factors, role bindings, and SCIM tokens.
- `PATCH /enterprise/auth/policy` updates tenant auth policy.
- `GET /enterprise/idps` lists tenant IdPs.
- `POST /enterprise/idps` creates an OIDC/OAuth2/SAML provider.
- `PATCH /enterprise/idps/:providerId` updates a provider.
- `DELETE /enterprise/idps/:providerId` disables a provider.
- `GET /enterprise/scim/tokens` lists token metadata.
- `POST /enterprise/scim/tokens` creates a SCIM bearer token and returns the raw secret once.
- `DELETE /enterprise/scim/tokens/:tokenId` revokes a SCIM token.
- `GET /enterprise/rbac/role-bindings` lists group-to-role bindings.
- `POST /enterprise/rbac/role-bindings` creates or updates a binding.
- `DELETE /enterprise/rbac/role-bindings/:bindingId` deletes a binding.

Example IdP creation payload:

```json
{
  "type": "oidc",
  "name": "Azure AD",
  "issuer": "https://login.microsoftonline.com/<tenant-id>/v2.0",
  "authorization_url": "https://login.microsoftonline.com/<tenant-id>/oauth2/v2.0/authorize",
  "token_url": "https://login.microsoftonline.com/<tenant-id>/oauth2/v2.0/token",
  "userinfo_url": "https://graph.microsoft.com/oidc/userinfo",
  "jwks_url": "https://login.microsoftonline.com/<tenant-id>/discovery/v2.0/keys",
  "client_id": "...",
  "client_secret": "...",
  "scopes": "openid email profile",
  "metadata": { "domains": ["example.com"], "sso_satisfies_mfa": false },
  "attribute_map": { "email": "email", "subject": "sub", "name": "name", "groups": "groups" }
}
```

Example role binding payload:

```json
{
  "external_group": "Engineering",
  "tenant_role": "security_admin",
  "app_role": "admin",
  "permissions": ["audit:read", "sso:write"],
  "priority": 10
}
```

## User-facing authentication API

- `GET /auth/sso/providers?email=user@example.com` discovers SSO providers by email domain.
- `GET /auth/sso/:providerId/start?redirect_to=/dashboard` starts SSO.
- `GET /auth/sso/callback` completes OIDC/OAuth2.
- `POST /auth/sso/saml/acs` completes SAML.
- `POST /auth/mfa/verify` completes an MFA challenge.
- `GET /auth/mfa/factors` lists the signed-in user MFA factors.
- `POST /auth/mfa/totp/setup` creates a TOTP setup secret and otpauth URL.
- `POST /auth/mfa/totp/confirm` confirms TOTP enrollment.
- `DELETE /auth/mfa/factors/:factorId` disables a factor.
- `GET /auth/permissions` returns effective tenant/app roles and permissions.

Password login now returns HTTP `202` with `mfa_required: true` when a tenant or user factor requires MFA. The frontend handles that response and prompts for a 6-digit code.

## SCIM 2.0 endpoints

SCIM uses bearer tokens created through `/enterprise/scim/tokens`.

- `GET /scim/v2/ServiceProviderConfig`
- `GET /scim/v2/Schemas`
- `GET /scim/v2/ResourceTypes`
- `GET /scim/v2/Users`
- `POST /scim/v2/Users`
- `GET /scim/v2/Users/:userId`
- `PUT /scim/v2/Users/:userId`
- `PATCH /scim/v2/Users/:userId`
- `DELETE /scim/v2/Users/:userId`

SCIM user operations create or update `auth_users`, tenant membership, app profile rows, and enterprise role assignments.

## Frontend changes

- `src/pages/AuthPage.tsx` discovers SSO providers after the user enters an email domain and shows SSO buttons.
- The login form handles MFA challenges without leaving the page.
- `src/contexts/AuthContext.tsx` exposes MFA/SSO helpers and globally consumes successful SSO callback sessions.
- `src/integrations/mysql/client.ts` includes SSO provider discovery, SSO start, callback completion, MFA verification, and TOTP enrollment helpers.

## Operational notes

- Run `npm run migrate` before deploying the updated API.
- Configure `API_PUBLIC_URL` to the externally reachable API prefix used by IdP callback URLs.
- Configure redirect/callback URLs in your IdP as `${API_PUBLIC_URL}/auth/sso/callback` for OIDC/OAuth2 and `${API_PUBLIC_URL}/auth/sso/saml/acs` for SAML.
- For SAML production deployments, place a SAML-aware gateway/proxy in front of the API or add native XML signature validation before disabling the proxy requirement.
