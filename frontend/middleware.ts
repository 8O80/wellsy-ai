import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Public routes that don't require authentication
const publicRoutes = ["/", "/auth/login", "/auth/signup", "/auth/complete-profile"];

// Protected routes that require authentication
const protectedRoutes = ["/home", "/chat", "/appointments", "/profile"];

// Check if a route is public
function isPublicRoute(pathname: string): boolean {
  return publicRoutes.some((route) => pathname === route || pathname.startsWith(route));
}

// Check if a route is protected
function isProtectedRoute(pathname: string): boolean {
  return protectedRoutes.some((route) => pathname.startsWith(route));
}

// Verify authentication by checking with backend
async function verifyAuth(request: NextRequest): Promise<boolean> {
  try {
    // Remove trailing slash from API_BASE_URL to prevent double slashes
    const getApiBaseUrl = (): string => {
      const url = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      return url.replace(/\/+$/, ''); // Remove trailing slashes
    };
    const API_BASE_URL = getApiBaseUrl();
    
    // Get the cookie from the request
    const cookie = request.cookies.get("token");
    
    // No token cookie = not authenticated
    if (!cookie || !cookie.value) {
      console.log("[Middleware] No token cookie found");
      return false;
    }

    // Get all cookies to forward them
    const allCookies = request.cookies.getAll();
    const cookieString = allCookies.map(c => `${c.name}=${c.value}`).join("; ");

    // Make a request to the backend to verify the token
    // Add timeout to prevent hanging
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000); // Reduced timeout to 3 seconds
    
    try {
      const response = await fetch(`${API_BASE_URL}/auth/me`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieString, // Forward all cookies
          Origin: request.headers.get("origin") || request.nextUrl.origin, // Include origin for CORS
        },
        signal: controller.signal,
        // Note: We can't use credentials: 'include' in middleware fetch
        // So we manually forward the cookie header
      });

      clearTimeout(timeoutId);
      
      if (!response.ok) {
        // If it's a CORS error (status 0) or network error, allow the request
        // The client-side will handle authentication errors
        if (response.status === 0 || response.status >= 500) {
          console.log(`[Middleware] Backend error (${response.status}), allowing request (client will handle)`);
          return true; // Allow request, let client handle auth
        }
        console.log(`[Middleware] Auth check failed: ${response.status}`);
        return false;
      }
      
      console.log("[Middleware] Auth check passed");
      return true;
    } catch (fetchError: any) {
      clearTimeout(timeoutId);
      if (fetchError.name === 'AbortError') {
        console.error("[Middleware] Auth verification timeout - allowing request (client will handle)");
        // On timeout, allow the request - the client will handle authentication
        return true;
      } else {
        console.error("[Middleware] Auth verification error:", fetchError.message);
        // On network/CORS errors, allow the request - the client will handle authentication
        // This prevents blocking users when there are temporary network issues
        return true;
      }
    }
  } catch (error) {
    // If backend is not available, allow the request - client will handle auth
    console.error("[Middleware] Auth verification error:", error);
    // Be more lenient - allow the request and let the client handle authentication
    // This prevents blocking users when middleware can't verify auth
    return true;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  // Skip middleware for static files and API routes
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/static") ||
    pathname.match(/\.(ico|png|jpg|jpeg|svg|css|js)$/)
  ) {
    return NextResponse.next();
  }

  const isPublic = isPublicRoute(pathname);
  const isProtected = isProtectedRoute(pathname);
  const isAuthPage = pathname.startsWith("/auth/");

  // If it's neither public nor protected, allow it (like 404 pages)
  if (!isPublic && !isProtected) {
    return NextResponse.next();
  }

  // For protected routes, ALWAYS verify authentication
  if (isProtected) {
    const isAuthenticated = await verifyAuth(request);
    
    if (!isAuthenticated) {
      console.log(`[Middleware] Blocking access to protected route: ${pathname}`);
      const url = request.nextUrl.clone();
      url.pathname = "/auth/login";
      url.searchParams.set("redirect", pathname); // Save where they wanted to go
      return NextResponse.redirect(url);
    }
  }

  // For auth pages, check if user is already authenticated
  if (isAuthPage) {
    const isAuthenticated = await verifyAuth(request);
    
    if (isAuthenticated) {
      console.log(`[Middleware] Redirecting authenticated user from auth page to home`);
      const url = request.nextUrl.clone();
      url.pathname = "/home";
      return NextResponse.redirect(url);
    }
  }

  // Allow the request to proceed
  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)",
  ],
};
