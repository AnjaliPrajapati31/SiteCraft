export async function api(
    path: string,
    method = 'GET',
    body?: Record<string, unknown> | FormData,
) {
    const token =
        document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
            ?.content || '';
    const response = await fetch(path, {
        method,
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'X-CSRF-TOKEN': token,
            ...(body instanceof FormData
                ? {}
                : { 'Content-Type': 'application/json' }),
        },
        ...(body
            ? { body: body instanceof FormData ? body : JSON.stringify(body) }
            : {}),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok)
        throw new Error(
            response.status === 419
                ? 'Your session expired. Refresh the page and sign in again.'
                : Object.values(data.errors || {})
                      .flat()
                      .join(' ') ||
                      data.message ||
                      'Something went wrong. Please try again.',
        );
    return data;
}
