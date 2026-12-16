import 'server-only'

/**
 * Get the internal service token for service-to-service authentication
 * @returns The service token from environment variable
 */
export function getInternalServiceToken(): string | undefined {
    const token = process.env.INTERNAL_SERVICE_TOKEN
    if (!token || token.trim().length === 0) {
        return undefined
    }
    return token.trim()
}

/**
 * Build headers with internal service token
 * @param baseHeaders Optional base headers to extend
 * @returns Headers with X-Service-Token included
 */
export function buildInternalServiceHeaders(baseHeaders?: HeadersInit): Headers {
    const headers = new Headers(baseHeaders)
    const token = getInternalServiceToken()

    if (token) {
        headers.set('X-Service-Token', token)
    }

    return headers
}
