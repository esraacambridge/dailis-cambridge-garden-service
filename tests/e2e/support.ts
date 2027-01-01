import { expect, type Page } from '@playwright/test';
import { deflateSync } from 'node:zlib';
import UTIF from 'utif';

const backendUrl = 'http://127.0.0.1:54321';

function pngChunk(type: string, data: Buffer) {
  const name = Buffer.from(type);
  const body = Buffer.concat([name, data]);
  let checksum = 0xffffffff;
  for (const byte of body) {
    checksum ^= byte;
    for (let bit = 0; bit < 8; bit++) checksum = (checksum >>> 1) ^ (checksum & 1 ? 0xedb88320 : 0);
  }
  const header = Buffer.alloc(4);
  header.writeUInt32BE(data.length);
  const footer = Buffer.alloc(4);
  footer.writeUInt32BE((checksum ^ 0xffffffff) >>> 0);
  return Buffer.concat([header, body, footer]);
}

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  pngChunk('IHDR', Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0])),
  pngChunk('IDAT', deflateSync(Buffer.from([0, 34, 139, 42, 255]))),
  pngChunk('IEND', Buffer.alloc(0)),
]);

type MockProject = {
  id: string;
  title: string;
  service_id: string;
  description: string;
  location: string;
  project_date: string | null;
  display_type: 'Before & After' | 'Gallery Only';
  cover_image_path: string | null;
  is_published: boolean;
  show_on_home: boolean;
  created_at: string;
  services: { name: string; slug: string };
  project_images: Array<Record<string, unknown>>;
};

export type MockBackend = {
  projects: MockProject[];
  uploadedProjectImages: Array<{ path: string; contentType: string | undefined }>;
  uploadedBookingImages: Array<{ path: string; contentType: string | undefined }>;
  uploadedServiceImages: Array<{ path: string; contentType: string | undefined }>;
  removedServiceImages: string[];
  serviceImageUploadFailures: number;
  serviceImageUrl: string | null;
  bookingArguments: Array<Record<string, unknown>>;
  bookingPhotos: Array<{ id: string; booking_id: string; storage_path: string }>;
  bookings: Array<Record<string, unknown>>;
};

const service = {
  id: 'service-1',
  slug: 'grass-cutting-cambridge',
  name: 'Grass Cutting',
  short_description: 'Lawn care in Cambridge.',
  description: 'Friendly lawn care for Cambridge gardens.',
  seo_title: 'Grass Cutting Cambridge',
  seo_description: 'Grass cutting in Cambridge.',
  benefits: [],
  image_url: null,
  is_active: true,
  display_order: 1,
  show_in_header: true,
  header_order: 1,
  header_icon: 'leaf',
};

export function imageFiles(count: number, prefix: string) {
  return Array.from({ length: count }, (_, index) => ({
    name: `${prefix}-${index + 1}.png`,
    mimeType: 'image/png',
    buffer: png,
  }));
}

export function tiffImageFile() {
  const image = UTIF.encodeImage(new Uint8Array([34, 139, 42, 255]), 1, 1);
  return { name: 'garden.tiff', mimeType: 'image/tiff', buffer: Buffer.from(image) };
}

export function svgImageFile() {
  return {
    name: 'garden.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1" onload="alert(1)"><script>alert(1)</script><rect width="1" height="1" fill="#228822"/></svg>'),
  };
}

export async function installSupabaseMock(page: Page): Promise<MockBackend> {
  const backend: MockBackend = {
    projects: [],
    uploadedProjectImages: [],
    uploadedBookingImages: [],
    uploadedServiceImages: [],
    removedServiceImages: [],
    serviceImageUploadFailures: 0,
    serviceImageUrl: null,
    bookingArguments: [],
    bookingPhotos: [],
    bookings: [],
  };
  let isAdmin = false;
  let nextProjectId = 1;
  let nextImageId = 1;

  await page.route(`${backendUrl}/**`, async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const respond = (data: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });

    if (path.startsWith('/auth/v1/token')) {
      isAdmin = true;
      return respond({
        access_token: 'playwright-access-token',
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: 'playwright-refresh-token',
        user: { id: 'admin-1', aud: 'authenticated', role: 'authenticated', email: 'admin@example.com' },
      });
    }
    if (path === '/auth/v1/user') {
      return respond({ id: 'admin-1', aud: 'authenticated', role: 'authenticated', email: 'admin@example.com' });
    }
    if (path === '/rest/v1/rpc/is_admin') return respond(isAdmin);
    if (path === '/rest/v1/rpc/create_booking') {
      const args = request.postDataJSON() as Record<string, unknown>;
      backend.bookingArguments.push(args);
      const bookingId = `booking-${backend.bookings.length + 1}`;
      const reference = `CG-E2E${backend.bookings.length + 1}`;
      backend.bookings.push({
        id: bookingId,
        reference,
        full_name: args.p_full_name,
        email: args.p_email,
        phone: args.p_phone,
        service_id: service.id,
        preferred_date: null,
        preferred_time: null,
        property_address: null,
        postcode: null,
        job_description: null,
        marketing_source: args.p_marketing_source,
        marketing_source_other: null,
        status: 'New',
        internal_notes: null,
        created_at: new Date().toISOString(),
        services: { name: service.name, slug: service.slug },
      });
      const paths = args.p_photo_paths as string[];
      paths.forEach((storagePath, index) => backend.bookingPhotos.push({ id: `booking-photo-${index + 1}`, booking_id: bookingId, storage_path: storagePath }));
      return respond([{ booking_id: bookingId, booking_reference: reference }]);
    }
    if (path.startsWith('/storage/v1/object/sign/')) {
      const publicPath = path.replace('/storage/v1/object/sign/', '/storage/v1/object/public/');
      return respond({ signedURL: `${backendUrl}${publicPath}` });
    }
    if (path === '/storage/v1/object/site-assets' && request.method() === 'DELETE') {
      const body = request.postDataJSON() as { prefixes: string[] };
      backend.removedServiceImages.push(...body.prefixes.filter(prefix => prefix.startsWith('services/')));
      return respond({});
    }
    if (path.startsWith('/storage/v1/object/')) {
      if (request.method() === 'GET') return route.fulfill({ status: 200, contentType: 'image/png', body: png });
      if (path.includes('/site-assets/services/') && backend.serviceImageUploadFailures > 0) {
        backend.serviceImageUploadFailures -= 1;
        return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'Temporary upload failure' }) });
      }
      const body = request.postDataBuffer()?.toString('latin1') ?? '';
      const contentType = body.match(/Content-Type:\s*(image\/[a-z0-9.+-]+)/i)?.[1].toLowerCase() ?? request.headers()['content-type'];
      if (path.includes('/booking-photos/')) backend.uploadedBookingImages.push({ path, contentType });
      if (path.includes('/project-images/')) backend.uploadedProjectImages.push({ path, contentType });
      if (path.includes('/site-assets/services/')) backend.uploadedServiceImages.push({ path, contentType });
      return respond({});
    }
    if (path === '/rest/v1/services' && request.method() === 'GET') return respond([{ ...service, image_url: backend.serviceImageUrl }]);
    if (path === '/rest/v1/services' && request.method() === 'PATCH') {
      const body = request.postDataJSON() as { image_url?: string | null };
      backend.serviceImageUrl = body.image_url ?? null;
      return route.fulfill({ status: 204, body: '' });
    }
    if (path === '/rest/v1/service_areas' || path === '/rest/v1/contact_messages') return respond([]);
    if (path === '/rest/v1/bookings') return respond(backend.bookings);
    if (path === '/rest/v1/booking_photos') {
      const bookingId = url.searchParams.get('booking_id')?.replace('eq.', '');
      return respond(backend.bookingPhotos.filter(photo => photo.booking_id === bookingId));
    }
    if (path === '/rest/v1/projects' && request.method() === 'GET') {
      const publicOnly = url.searchParams.get('is_published') === 'eq.true';
      return respond(backend.projects.filter(project => !publicOnly || project.is_published));
    }
    if (path === '/rest/v1/projects' && request.method() === 'POST') {
      const data = request.postDataJSON() as Record<string, unknown>;
      const project: MockProject = {
        ...data,
        id: `project-${nextProjectId++}`,
        created_at: new Date().toISOString(),
        services: { name: service.name, slug: service.slug },
        project_images: [],
      } as MockProject;
      backend.projects.unshift(project);
      return respond(project, 201);
    }
    if (path === '/rest/v1/projects' && request.method() === 'PATCH') {
      const projectId = url.searchParams.get('id')?.replace('eq.', '');
      const project = backend.projects.find(item => item.id === projectId);
      if (!project) return respond({ message: 'Project not found' }, 404);
      Object.assign(project, request.postDataJSON());
      const selected = url.searchParams.has('select');
      return selected ? respond(project) : route.fulfill({ status: 204, body: '' });
    }
    if (path === '/rest/v1/project_images' && request.method() === 'POST') {
      const rows = request.postDataJSON() as Array<Record<string, unknown>>;
      const inserted = rows.map(row => {
        const owner = backend.projects.find(project => project.id === row.project_id);
        const existing = owner?.project_images.find(image => image.id === row.id);
        if (existing) {
          Object.assign(existing, row);
          return existing;
        }
        const created = { ...row, id: `image-${nextImageId++}` };
        owner?.project_images.push(created);
        return created;
      });
      return respond(inserted, 201);
    }
    if (path === '/rest/v1/project_images' && request.method() === 'DELETE') {
      const imageId = url.searchParams.get('id')?.replace('eq.', '');
      backend.projects.forEach(project => {
        project.project_images = project.project_images.filter(image => image.id !== imageId);
      });
      return route.fulfill({ status: 204, body: '' });
    }
    if (path === '/rest/v1/project_images' && request.method() === 'GET') return respond([]);
    return respond({ message: `Unhandled mock request: ${request.method()} ${path}` }, 404);
  });

  return backend;
}

export async function signInAsAdmin(page: Page) {
  await page.goto('/admin');
  await page.getByLabel('Email address').fill('admin@example.com');
  await page.getByLabel('Password').fill('playwright-password');
  await page.getByRole('button', { name: /Sign in/i }).click();
  await expect(page.getByRole('heading', { name: 'Good morning, Dailis.' })).toBeVisible();
  await page.getByRole('button', { name: 'Our work', exact: true }).click();
}

export async function fillProjectDetails(page: Page, title: string) {
  await page.getByLabel('Project title').fill(title);
  await page.getByLabel('Related service').selectOption({ label: 'Grass Cutting' });
  await page.getByLabel('Project description').fill('A garden project used for image upload validation.');
  await page.getByLabel('Publish to website').check();
}
