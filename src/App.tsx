import { FormEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  Copy,
  ChevronRight,
  ChevronUp,
  Droplets,
  Facebook,
  Flower2,
  FileText,
  ImagePlus,
  Leaf,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Paintbrush,
  Pencil,
  Phone,
  Plus,
  Scissors,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trees,
  Truck,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { supabase, publicAssetUrl } from '@/lib/supabase';
import { appendUniqueFiles, mapWithConcurrency, optimiseImage, sameFile } from '@/lib/image-uploads';
import type { Booking, BookingPhoto, ContactMessage, Project, ProjectImage, Service, ServiceArea, ServiceImage, WebsiteSettings } from '@/lib/types';

const PHONE = '07823802650';
const EMAIL = 'dailiscacs@gmail.com';
const HERO_IMAGE = '/Manicured_English_Garden_in_Bloom.webp';
const LAWN_IMAGE = 'https://images.pexels.com/photos/15252153/pexels-photo-15252153.jpeg?auto=compress&cs=tinysrgb&h=650&w=940';
const GARDEN_IMAGE = 'https://images.pexels.com/photos/27397124/pexels-photo-27397124.jpeg?auto=compress&cs=tinysrgb&h=650&w=940';
const PATIO_IMAGE = 'https://images.pexels.com/photos/8143683/pexels-photo-8143683.jpeg?auto=compress&cs=tinysrgb&h=650&w=940';
const LOGO_PATH = '/Dailis_Cambridge_Garden_Logo.webp';

const serviceNames = [
  ['grass-cutting-cambridge', 'Grass Cutting'],
  ['garden-clearance-cambridge', 'Garden Clearance'],
  ['hedge-trimming-cambridge', 'Hedge & Bush Trimming'],
  ['driveway-cleaning-cambridge', 'Driveway Weed Removal'],
  ['painting-decorating-cambridge', 'Painting & Decorating'],
  ['weeding-cambridge', 'Weeding'],
  ['planting-services-cambridge', 'Planting Services'],
  ['jet-washing-cambridge', 'Jet Washing'],
  ['fence-painting-cambridge', 'Fence & Shed Painting'],
  ['fence-repairs-cambridge', 'Fence Repairs'],
  ['outdoor-cleaning-cambridge', 'Outdoor Area Cleaning'],
  ['waste-removal-cambridge', 'Waste Removal'],
  ['general-maintenance-cambridge', 'General Maintenance & Small Jobs'],
] as const;

const fallbackServiceDescriptions: Record<string, string> = {
  'grass-cutting-cambridge': 'Neat, reliable lawn mowing for gardens of every size.',
  'garden-clearance-cambridge': 'Clear overgrown, cluttered, or tired outdoor spaces.',
  'hedge-trimming-cambridge': 'Bring shape and definition back to hedges and shrubs.',
  'driveway-cleaning-cambridge': 'Remove weeds and tidy the hardstanding around your home.',
  'painting-decorating-cambridge': 'Freshen up rooms, features, and property areas with a clean finish.',
  'weeding-cambridge': 'Take back control of borders, beds, and paved areas.',
  'planting-services-cambridge': 'Add new life and structure to your outdoor space.',
  'jet-washing-cambridge': 'Refresh patios, paths, and suitable outdoor surfaces.',
  'fence-painting-cambridge': 'Protect and refresh outdoor timber with a careful paint finish.',
  'fence-repairs-cambridge': 'Practical repairs to help keep garden boundaries secure and tidy.',
  'outdoor-cleaning-cambridge': 'Bring patios, paths, and garden areas back to a cleaner standard.',
  'waste-removal-cambridge': 'Clear away garden waste and unwanted outdoor materials.',
  'general-maintenance-cambridge': 'Flexible help for the outdoor jobs that do not fit one box.',
};

const marketingSources = ['Google Search', 'Google Maps', 'Facebook', 'Instagram', 'TikTok', 'Recommendation from a Friend', 'Returning Customer', 'Leaflet / Flyer', 'Other'];
const statusOptions: Booking['status'][] = ['New', 'Pending', 'Confirmed', 'Completed', 'Cancelled'];

type UploadedProjectImage = {
  file: File;
  image_type: ProjectImage['image_type'];
  storage_path: string;
  row?: ProjectImage;
};

type BookingPhotoSelection = {
  id: string;
  file: File;
  previewUrl: string;
  path?: string;
  failed: boolean;
};

function getRoute() {
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  const query = new URLSearchParams(window.location.search);
  return { path, query };
}

function navigate(path: string) {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function assetForProject(path: string | null) {
  return path ? publicAssetUrl('project-images', path) : GARDEN_IMAGE;
}

function projectGalleryImages(project: Project) {
  return (project.project_images ?? [])
    .filter(image => image.image_type === 'gallery')
    .sort((left, right) => left.sort_order - right.sort_order || left.id.localeCompare(right.id));
}

function projectCoverPath(project: Project) {
  if (project.display_type === 'Gallery Only') {
    return project.cover_image_path ?? projectGalleryImages(project)[0]?.storage_path ?? null;
  }
  return project.cover_image_path ?? project.project_images?.[0]?.storage_path ?? null;
}

function assetForLogo(path: string | null) {
  if (!path || path === LOGO_PATH || path.endsWith('Dailis_Cambridge_Garden_Logo.webp')) return LOGO_PATH;
  return publicAssetUrl('site-assets', path);
}

function assetForServiceImage(path: string) { return publicAssetUrl('site-assets', path); }

const HEADER_ICON_OPTIONS: { key: string; label: string }[] = [
  { key: 'leaf', label: 'Leaf' },
  { key: 'flower', label: 'Flower' },
  { key: 'scissors', label: 'Scissors' },
  { key: 'droplets', label: 'Water drop' },
  { key: 'paintbrush', label: 'Paint brush' },
  { key: 'truck', label: 'Truck' },
  { key: 'wrench', label: 'Wrench' },
  { key: 'trees', label: 'Trees' },
  { key: 'sparkles', label: 'Sparkles' },
];

function HeaderIcon({ icon }: { icon: string | null }) {
  const icons: Record<string, React.ComponentType<{ size?: number | string }>> = { leaf: Leaf, flower: Flower2, scissors: Scissors, droplets: Droplets, paintbrush: Paintbrush, truck: Truck, wrench: Wrench, trees: Trees, sparkles: Sparkles };
  const Icon = icon ? icons[icon] : undefined;
  return Icon ? <Icon size={15} /> : null;
}

function Button({ children, onClick, variant = 'primary', type = 'button', disabled = false }: { children: React.ReactNode; onClick?: () => void; variant?: 'primary' | 'yellow' | 'outline' | 'dark' | 'ghost'; type?: 'button' | 'submit'; disabled?: boolean }) {
  return <button type={type} onClick={onClick} disabled={disabled} className={`button button-${variant} ${disabled ? 'is-disabled' : ''}`}>{children}</button>;
}

function SectionEyebrow({ children }: { children: React.ReactNode }) {
  return <p className="eyebrow"><span className="eyebrow-line" />{children}</p>;
}

function Logo({ settings }: { settings: WebsiteSettings | null }) {
  return <button className="brand" onClick={() => navigate('/')} aria-label="Dailis Cambridge Garden Services home"><img src={assetForLogo(settings?.logo_path ?? null)} alt="Cambridge Garden" /><span>CAMBRIDGE GARDEN</span></button>;
}

function Header({ settings, headerServices }: { settings: WebsiteSettings | null; headerServices: Service[] }) {
  const [open, setOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const links = [['/', 'Home'], ['/about', 'About'], ['/services', 'Services'], ['/our-work', 'Our Work'], ['/contact', 'Contact']];
  return <header className="site-header">
    <div className="top-strip"><div className="container top-strip-inner"><span><MapPin size={14} /> Cambridge, United Kingdom</span><span className="top-strip-promise">Free quotes · Friendly, reliable service</span><a href={`tel:${PHONE}`}><Phone size={14} /> {PHONE}</a></div></div>
    <div className="container nav-inner">
      <Logo settings={settings} />
      <nav className={open ? 'main-nav is-open' : 'main-nav'}>{links.map(([href, label]) => <button key={href} className="nav-link" onClick={() => { navigate(href); setOpen(false); setServicesOpen(false); }}>{label}</button>)}{headerServices.length > 0 && <div className={servicesOpen ? 'nav-services is-open' : 'nav-services'}>
        <button className="nav-link nav-services-toggle" onClick={() => setServicesOpen(!servicesOpen)} aria-expanded={servicesOpen}>Services menu <ChevronDown size={15} /></button>
        {servicesOpen && <div className="nav-services-panel">{headerServices.map(service => <button key={service.slug} onClick={() => { navigate(`/${service.slug}`); setOpen(false); setServicesOpen(false); }}><HeaderIcon icon={service.header_icon} /> {service.name}</button>)}</div>}
      </div>}<Button onClick={() => { navigate('/book'); setOpen(false); setServicesOpen(false); }} variant="primary">Book a service <ArrowUpRight size={16} /></Button></nav>
      <button className="menu-button" onClick={() => { setOpen(!open); setServicesOpen(false); }} aria-label="Toggle navigation" aria-expanded={open}>{open ? <X /> : <Menu />}</button>
    </div>
  </header>;
}

function Footer({ settings }: { settings: WebsiteSettings | null }) {
  return <footer className="site-footer"><div className="container footer-grid"><div><Logo settings={settings} /><p className="footer-copy">Professional gardening and property maintenance for homes across Cambridge.</p><div className="footer-social"><a href={`mailto:${EMAIL}`} aria-label="Email Dailis Cambridge Garden Services"><Mail size={17} /></a><a href="https://wa.me/447823802650" target="_blank" rel="noopener noreferrer" aria-label="Contact us on WhatsApp"><svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" /></svg></a><a href={`tel:${PHONE}`} aria-label="Call Dailis Cambridge Garden Services"><Phone size={17} /></a><a href="https://www.facebook.com/share/1JAzczyFnw/" target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Facebook size={17} /></a></div><section className="footer-review" aria-labelledby="footer-review-title"><h3 id="footer-review-title">Happy with our work?</h3><p>Your feedback helps our local business grow. We'd love to hear about your experience with Dailis Cambridge Garden Services.</p><a className="footer-review-button" href="https://g.page/r/CZpyLivnMQByEAE/review" target="_blank" rel="noopener noreferrer"><svg className="google-review-icon" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.1c-.5 2.7-2 5-4.3 6.5v5.3h7c4.1-3.8 6.4-9.3 6.4-15.8z" /><path fill="#34A853" d="M24 44c5.8 0 10.7-1.9 14.3-5.2l-7-5.3c-1.9 1.3-4.3 2-7.3 2-5.6 0-10.4-3.8-12.1-8.9H4.7v5.5C8.3 39.2 15.6 44 24 44z" /><path fill="#FBBC05" d="M11.9 26.6c-.4-1.3-.7-2.7-.7-4.1s.2-2.8.7-4.1v-5.5H4.7C3.2 15.8 2.3 19 2.3 22.5s.9 6.7 2.4 9.6l7.2-5.5z" /><path fill="#EA4335" d="M24 9.5c3.2 0 6.1 1.1 8.3 3.3l6.2-6.2C34.7 3.1 29.8 1 24 1 15.6 1 8.3 5.8 4.7 12.9l7.2 5.5C13.6 13.3 18.4 9.5 24 9.5z" /></svg><span>Leave us a Google Review ⭐</span></a></section></div><div><h3>Explore</h3><button onClick={() => navigate('/services')}>Our services</button><button onClick={() => navigate('/our-work')}>Our work</button><button onClick={() => navigate('/about')}>About Dailis</button><button onClick={() => navigate('/contact')}>Contact us</button></div><div><h3>Get in touch</h3><a href={`tel:${PHONE}`}><Phone size={15} /> {PHONE}</a><a href={`mailto:${EMAIL}`}><Mail size={15} /> {EMAIL}</a><span><MapPin size={15} /> Cambridge, UK</span><Button onClick={() => navigate('/book')} variant="yellow">Request a free quote <ArrowUpRight size={16} /></Button></div></div><div className="container footer-bottom"><span>© 2027 Dailis Cambridge Garden Services. All Rights Reserved.</span><span className="footer-credit">Website Designed &amp; Developed by Edeisa Digital Solutions <a href="https://www.facebook.com/share/1ATibq9dod/" target="_blank" rel="noopener noreferrer" aria-label="Edeisa Digital Solutions on Facebook"><Facebook size={14} /></a></span></div></footer>;
}

function FloatingActions() {
  return <div className="floating-actions"><a href={`tel:${PHONE}`} className="floating-call"><Phone size={17} /> <span>Call Dailis</span></a><button onClick={() => navigate('/book')} className="floating-book"><CalendarDays size={17} /> <span>Book online</span></button></div>;
}

function Home({ services, projects, areas }: { services: Service[]; projects: Project[]; areas: ServiceArea[] }) {
  const featuredServices = services.length ? services.slice(0, 6) : serviceNames.slice(0, 6).map(([slug, name], index) => ({ id: slug, slug, name, short_description: fallbackServiceDescriptions[slug], description: '', seo_title: '', seo_description: '', benefits: [], image_url: [LAWN_IMAGE, GARDEN_IMAGE, HERO_IMAGE, PATIO_IMAGE, GARDEN_IMAGE, HERO_IMAGE][index], is_active: true, display_order: index, show_in_header: false, header_order: 0, header_icon: null }));
  const homeProjects = useMemo(() => { const picked = projects.filter(project => project.show_on_home); return (picked.length ? picked : projects).slice(0, 3); }, [projects]);
  return <>
    <section className="hero"><div className="hero-image" role="img" aria-label="Lush English garden surrounding a Cambridge home" style={{ backgroundImage: `url(${HERO_IMAGE})` }} /><div className="hero-overlay" /><div className="container hero-content"><div className="hero-copy"><SectionEyebrow>Cambridge garden care</SectionEyebrow><h1>Professional Gardening &amp; Garden Maintenance Services in Cambridge</h1><p>Professional gardening and property maintenance services in Cambridge, delivered with care, clarity, and a tidy finish.</p><div className="hero-actions"><Button onClick={() => navigate('/book')}>Book a service <ArrowUpRight size={17} /></Button><a className="button button-yellow" href={`tel:${PHONE}`}><Phone size={17} /> Call now <span>{PHONE}</span></a></div><div className="hero-proof"><span><Check size={15} /> Free quotes</span><span><Check size={15} /> Regular visits</span><span><Check size={15} /> 2027 bookings open</span></div></div><div className="hero-note"><span className="hero-note-number">01</span><span>Garden care<br />made simple</span></div></div></section>
    <section className="intro-section section"><div className="container intro-grid"><div><SectionEyebrow>Why Cambridge Garden</SectionEyebrow><h2>A little more care goes a long way.</h2></div><div><p className="lead">Dailis Cambridge Garden Services provides reliable gardening services in Cambridge that homeowners can count on, from regular garden maintenance visits to one-off lawn mowing, hedge cutting and pressure washing jobs.</p><p>Meet Dailis, your local gardener in Cambridge, providing friendly and dependable gardening and outdoor property maintenance services. Grass cutting, garden clearance, hedge and bush trimming, driveway cleaning, weeding, planting, jet washing, fence painting, fence repairs, waste removal, painting and decorating, outdoor cleaning and general maintenance are all available through one friendly local service.</p><Button variant="outline" onClick={() => navigate('/about')}>Meet Dailis <ArrowRight size={16} /></Button></div></div></section>
    <section className="services-section section section-muted"><div className="container"><div className="section-heading"><div><SectionEyebrow>What we do</SectionEyebrow><h2>Practical help for<br /><em>every kind of garden.</em></h2></div><button className="text-link" onClick={() => navigate('/services')}>View all services <ArrowUpRight size={17} /></button></div><div className="service-grid">{featuredServices.map((service, index) => <ServiceCard service={service} key={service.slug} index={index} />)}</div><div className="homepage-service-links"><h3>Gardening services in Cambridge</h3><div>{serviceNames.map(([slug, name]) => <a href={`/${slug}`} key={slug} onClick={event => { event.preventDefault(); navigate(`/${slug}`); }}>{name}</a>)}</div></div></div></section>
    <section className="split-feature section"><div className="container split-grid"><div className="split-image image-frame"><img src={LAWN_IMAGE} alt="Freshly mowed lawn for regular garden maintenance in Cambridge" /></div><div className="split-copy"><SectionEyebrow>Regular garden maintenance</SectionEyebrow><h2>Keep your garden looking good, all year round.</h2><p>Regular visits take the pressure off. Keep lawns, borders, hedges and outdoor areas looking cared for with a flexible maintenance routine built around your property.</p><ul className="check-list"><li><Check size={17} /> Mowing, edging and tidy-ups</li><li><Check size={17} /> Weeding and border care</li><li><Check size={17} /> Hedges, bushes and seasonal jobs</li></ul><Button onClick={() => navigate('/book')}>Arrange a regular visit <ArrowUpRight size={17} /></Button></div></div></section>
    <section className="work-preview section section-dark"><div className="container"><div className="section-heading light"><div><SectionEyebrow>Recent work</SectionEyebrow><h2>Good work should<br /><em>show for itself.</em></h2></div><button className="text-link light-link" onClick={() => navigate('/our-work')}>See our work <ArrowUpRight size={17} /></button></div>{projects.length ? <MarqueeRow>{homeProjects.map(project => <ProjectCard key={project.id} project={project} />)}</MarqueeRow> : <div className="empty-work"><Sparkles size={22} /><p>Dailis's latest Cambridge projects will appear here as they are published.</p></div>}</div></section>
    {areas.length > 0 && <section className="section areas-section"><div className="container"><div className="section-heading"><div><SectionEyebrow>Areas we cover</SectionEyebrow><h2>Local gardening services<br /><em>across Cambridge.</em></h2></div></div><p className="areas-intro">Dailis Cambridge Garden Services provides gardening services, garden maintenance and outdoor property care across Cambridge and the surrounding villages. If you are nearby but not listed, just ask — a free quote is always one message away.</p><ul className="areas-list">{areas.map(area => <li key={area.id}><MapPin size={15} /> {area.name}</li>)}</ul></div></section>}
    <section className="quote-banner section"><div className="container quote-inner"><div><SectionEyebrow>Ready when you are</SectionEyebrow><h2>No job too small.<br /><em>No job too big.</em></h2></div><div><p>Tell us what you need help with and Dailis will get back to you with a clear, no-obligation quote.</p><Button onClick={() => navigate('/book')} variant="dark">Get a free quote <ArrowUpRight size={17} /></Button></div></div></section>
  </>;
}

function ServiceCard({ service, index }: { service: Pick<Service, 'slug' | 'name' | 'short_description' | 'image_url'>; index: number }) {
  const fallbackImages = [LAWN_IMAGE, GARDEN_IMAGE, HERO_IMAGE, PATIO_IMAGE, GARDEN_IMAGE, HERO_IMAGE];
  return <button className="service-card" onClick={() => navigate(`/${service.slug}`)}><div className="service-card-image"><img src={service.image_url ?? fallbackImages[index % fallbackImages.length]} alt={`${service.name} service in a Cambridge garden`} /><span className="service-number">0{index + 1}</span></div><div className="service-card-body"><h3>{service.name}</h3><p>{service.short_description}</p><span className="card-arrow"><ArrowUpRight size={17} /></span></div></button>;
}

function PageIntro({ eyebrow, title, body, image = GARDEN_IMAGE }: { eyebrow: string; title: React.ReactNode; body: string; image?: string }) {
  return <section className="page-intro"><div className="page-intro-image" style={{ backgroundImage: `url(${image})` }} /><div className="page-intro-overlay" /><div className="container page-intro-content"><SectionEyebrow>{eyebrow}</SectionEyebrow><h1>{title}</h1><p>{body}</p></div></section>;
}

function About() {
  return <><PageIntro eyebrow="About Cambridge Garden" title={<>Good gardens start with<br /><em>good attention.</em></>} body="Friendly, flexible gardening and property maintenance for Cambridge homes." image={HERO_IMAGE} /><section className="section"><div className="container story-grid"><div><SectionEyebrow>Meet Dailis</SectionEyebrow><h2>A practical, personal service for your home.</h2></div><div className="story-copy"><p className="lead">Cambridge Garden is owned and run by Dailis, helping people across Cambridge keep their gardens and properties looking cared for.</p><p>Some jobs are regular. Some are one-offs. Some are the kind of job that has been waiting for the right time. The approach is simple: listen carefully, give a clear quote, and leave the space looking better than it was found.</p><p>From grass cutting and garden clearance to fence repairs, painting and outdoor cleaning, Cambridge Garden is here for small jobs and large jobs alike.</p></div></div></section><section className="values-section section section-muted"><div className="container"><div className="section-heading"><div><SectionEyebrow>The Cambridge Garden approach</SectionEyebrow><h2>Simple standards.<br /><em>Every visit.</em></h2></div></div><div className="value-grid"><div><span>01</span><h3>Clear from the start</h3><p>Free quotes and straightforward conversations about what needs doing.</p></div><div><span>02</span><h3>Flexible by nature</h3><p>Regular maintenance or one-off support, shaped around your property.</p></div><div><span>03</span><h3>Care in the details</h3><p>A tidy finish, thoughtful working, and respect for your home and garden.</p></div></div></div></section><section className="section cta-section"><div className="container cta-card"><div><SectionEyebrow>Have a job in mind?</SectionEyebrow><h2>Let's talk about<br /><em>your garden.</em></h2></div><Button onClick={() => navigate('/book')}>Request a free quote <ArrowUpRight size={17} /></Button></div></section></>;
}

function Services({ services }: { services: Service[] }) {
  const items = services.length ? services : serviceNames.map(([slug, name], index) => ({ id: slug, slug, name, short_description: fallbackServiceDescriptions[slug], description: '', seo_title: '', seo_description: '', benefits: [], image_url: null, is_active: true, display_order: index }));
  return <><PageIntro eyebrow="Our services" title={<>A better garden,<br /><em>one job at a time.</em></>} body="Professional gardening and property maintenance services across Cambridge, from regular visits to one-off jobs." image={GARDEN_IMAGE} /><section className="section"><div className="container"><div className="service-list-intro"><SectionEyebrow>All services</SectionEyebrow><p className="lead">Whatever needs doing outside, start with a free quote and a clear conversation about the job.</p></div><div className="service-list">{items.map((service, index) => <ServiceCard service={service} index={index} key={service.slug} />)}</div></div></section></>;
}

function Contact() {
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', message: '' });
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setState('sending');
    const { error } = await supabase.rpc('create_contact_message', { p_full_name: form.fullName, p_email: form.email, p_phone: form.phone, p_message: form.message });
    setState(error ? 'error' : 'sent');
    if (!error) setForm({ fullName: '', email: '', phone: '', message: '' });
  };
  return <><PageIntro eyebrow="Contact us" title={<>Tell us what<br /><em>needs doing.</em></>} body="Call, email, or send a message. Dailis is happy to talk through the job and provide a free quote." image={PATIO_IMAGE} /><section className="section"><div className="container contact-grid"><div><SectionEyebrow>Get in touch</SectionEyebrow><h2>Friendly advice is<br /><em>one message away.</em></h2><div className="contact-details"><a href={`tel:${PHONE}`}><span className="detail-icon"><Phone size={19} /></span><span><strong>Call Dailis</strong>{PHONE}</span></a><a href={`mailto:${EMAIL}`}><span className="detail-icon"><Mail size={19} /></span><span><strong>Email</strong>{EMAIL}</span></a><div><span className="detail-icon"><MapPin size={19} /></span><span><strong>Serving</strong>Cambridge, United Kingdom</span></div></div><Button onClick={() => navigate('/book')}>Book a service online <ArrowUpRight size={17} /></Button></div><form className="form-card" onSubmit={submit}><div className="form-card-heading"><MessageCircle size={20} /><div><h3>Send a message</h3><p>We will get back to you about your enquiry.</p></div></div><label>Full name<input required value={form.fullName} onChange={event => setForm({ ...form, fullName: event.target.value })} placeholder="Your name" /></label><label>Email address<input required type="email" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" /></label><label>Phone number <span className="optional">optional</span><input value={form.phone} onChange={event => setForm({ ...form, phone: event.target.value })} placeholder="Your phone number" /></label><label>How can we help?<textarea required rows={5} value={form.message} onChange={event => setForm({ ...form, message: event.target.value })} placeholder="Tell us a little about the job" /></label>{state === 'sent' && <div className="success-message"><Check size={17} /> Message sent. Thank you for getting in touch.</div>}{state === 'error' && <div className="error-message">We could not send that message. Please try again or call Dailis directly.</div>}<Button type="submit" disabled={state === 'sending'}>{state === 'sending' ? <><LoaderCircle className="spin" size={17} /> Sending</> : <>Send enquiry <ArrowUpRight size={17} /></>}</Button></form></div></section></>;
}

function BookingPage({ services, initialSlug }: { services: Service[]; initialSlug?: string }) {
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', serviceSlug: initialSlug ?? services[0]?.slug ?? serviceNames[0][0], time: '', address: '', postcode: '', description: '', source: '', sourceOther: '' });
  const [photos, setPhotos] = useState<BookingPhotoSelection[]>([]);
  const [state, setState] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [photoUploadCount, setPhotoUploadCount] = useState(0);
  const [photoActionError, setPhotoActionError] = useState('');
  const [reference, setReference] = useState('');
  const confirmationSectionRef = useRef<HTMLElement>(null);
  const confirmationHeadingRef = useRef<HTMLHeadingElement>(null);
  const photosRef = useRef<BookingPhotoSelection[]>([]);
  const photoUploadTasksRef = useRef(new Map<string, Promise<string>>());
  const submitInProgress = useRef(false);
  const bookingPageMountedRef = useRef(true);
  useEffect(() => { if (initialSlug) setForm(current => ({ ...current, serviceSlug: initialSlug })); }, [initialSlug]);
  useEffect(() => {
    bookingPageMountedRef.current = true;
    return () => {
      bookingPageMountedRef.current = false;
      const selectedPhotos = photosRef.current;
      photosRef.current = [];
      selectedPhotos.forEach(photo => URL.revokeObjectURL(photo.previewUrl));
      const pendingPaths = selectedPhotos.flatMap(photo => photo.path ? [photo.path] : []);
      if (pendingPaths.length) {
        void supabase.storage.from('booking-photos').remove(pendingPaths).then(({ error }) => {
          if (error) console.error('unsubmitted booking photo cleanup failed', error);
        });
      }
    };
  }, []);
  useLayoutEffect(() => {
    if (state !== 'success') return;
    confirmationHeadingRef.current?.focus({ preventScroll: true });
    const section = confirmationSectionRef.current;
    if (section) {
      window.scrollTo({
        top: window.scrollY + section.getBoundingClientRect().top,
        behavior: 'instant',
      });
    }
  }, [state]);
  const serviceOptions = services.length ? services : serviceNames.map(([slug, name]) => ({ slug, name }));

  const updatePhoto = (id: string, updates: Partial<BookingPhotoSelection>) => {
    const updated = photosRef.current.map(photo => photo.id === id ? { ...photo, ...updates } : photo);
    photosRef.current = updated;
    setPhotos(updated);
  };

  const uploadBookingPhoto = (photo: BookingPhotoSelection): Promise<string> => {
    if (photo.path) return Promise.resolve(photo.path);
    const activeTask = photoUploadTasksRef.current.get(photo.id);
    if (activeTask) return activeTask;
    setPhotoUploadCount(count => count + 1);
    const task = (async () => {
      const optimised = await optimiseImage(photo.file, 9_500_000);
      const currentPhoto = photosRef.current.find(item => item.id === photo.id);
      if (currentPhoto && bookingPageMountedRef.current) {
        const previewUrl = URL.createObjectURL(optimised);
        URL.revokeObjectURL(currentPhoto.previewUrl);
        updatePhoto(photo.id, { previewUrl });
      }
      const path = `pending/${crypto.randomUUID()}/${optimised.name}`;
      const { error } = await supabase.storage.from('booking-photos').upload(path, optimised, { upsert: false, contentType: optimised.type });
      if (error) throw error;
      if (!bookingPageMountedRef.current) {
        const { error: cleanupError } = await supabase.storage.from('booking-photos').remove([path]);
        if (cleanupError) console.error('unsubmitted booking photo cleanup failed', cleanupError);
        return path;
      }
      updatePhoto(photo.id, { path, failed: false });
      if (!photosRef.current.some(item => item.failed)) setPhotoActionError('');
      return path;
    })().catch(error => {
      console.error('booking photo upload failed', error);
      if (bookingPageMountedRef.current) {
        updatePhoto(photo.id, { failed: true });
        setPhotoActionError('One or more photos could not be uploaded. Remove them or try again.');
      }
      throw error;
    }).finally(() => {
      photoUploadTasksRef.current.delete(photo.id);
      if (bookingPageMountedRef.current) setPhotoUploadCount(count => Math.max(0, count - 1));
    });
    photoUploadTasksRef.current.set(photo.id, task);
    return task;
  };

  const addBookingPhotos = (files: File[]) => {
    const selected = appendUniqueFiles(photosRef.current.map(photo => photo.file), files);
    const additions = selected.slice(photosRef.current.length);
    if (!additions.length) return;
    const newPhotos = additions.map(file => ({ id: crypto.randomUUID(), file, previewUrl: URL.createObjectURL(file), failed: false }));
    const next = [...photosRef.current, ...newPhotos];
    photosRef.current = next;
    setPhotos(next);
    void mapWithConcurrency(newPhotos, 3, async photo => {
      try { await uploadBookingPhoto(photo); } catch { /* The selected photo remains available for retry or removal. */ }
    });
  };

  const removeBookingPhoto = async (photo: BookingPhotoSelection) => {
    const selectedPhoto = photosRef.current.find(item => item.id === photo.id) ?? photo;
    photosRef.current = photosRef.current.filter(item => item.id !== photo.id);
    setPhotos(photosRef.current);
    if (!photosRef.current.some(item => item.failed)) setPhotoActionError('');
    URL.revokeObjectURL(selectedPhoto.previewUrl);
    let path = selectedPhoto.path;
    const activeTask = photoUploadTasksRef.current.get(photo.id);
    if (activeTask) {
      try { path = await activeTask; } catch { return; }
    }
    if (path) {
      const { error } = await supabase.storage.from('booking-photos').remove([path]);
      if (error) {
        console.error('removed booking photo cleanup failed', error);
        setPhotoActionError('A photo could not be removed. Please try again.');
      }
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitInProgress.current) return;
    submitInProgress.current = true;
    setState('sending');
    try {
      const uploadPaths = await mapWithConcurrency(photosRef.current, 3, async photo => uploadBookingPhoto(photo));
      const { data, error } = await supabase.rpc('create_booking', { p_full_name: form.fullName, p_email: form.email, p_phone: form.phone, p_service_slug: form.serviceSlug, p_preferred_date: null, p_preferred_time: form.time, p_property_address: form.address, p_postcode: form.postcode, p_job_description: form.description, p_marketing_source: form.source, p_marketing_source_other: form.sourceOther, p_photo_paths: uploadPaths });
      if (error) throw error;
      const result = (Array.isArray(data) ? data[0] : data) as { booking_reference?: string } | null;
      setReference(result?.booking_reference ?? 'your booking request');
      photosRef.current.forEach(photo => URL.revokeObjectURL(photo.previewUrl));
      photosRef.current = [];
      setPhotos([]);
      setState('success');
    } catch (error) {
      console.error('booking submission failed', error);
      setState('error');
    } finally {
      submitInProgress.current = false;
    }
  };
  if (state === 'success') return <section ref={confirmationSectionRef} className="booking-page section"><div className="container confirmation-card"><div className="confirmation-icon"><Check size={30} /></div><SectionEyebrow>Request received</SectionEyebrow><h1 ref={confirmationHeadingRef} tabIndex={-1}>Thank you, {form.fullName.split(' ')[0] || 'there'}.</h1><p>Your booking request has been sent to Dailis. It is not confirmed yet — Dailis will review the date and time and get back to you.</p><div className="reference-box"><span>Booking reference</span><strong>{reference}</strong></div><div className="hero-actions"><Button onClick={() => navigate('/')}>Back to home</Button><a className="button button-yellow" href={`tel:${PHONE}`}><Phone size={17} /> Call Dailis</a></div></div></section>;
  return <section className="booking-page section"><div className="container booking-layout"><div className="booking-sidebar"><SectionEyebrow>Book a service</SectionEyebrow><h1>Let's get your<br /><em>job moving.</em></h1><p>Tell us what you need. This is a booking request, not a confirmed appointment.</p><div className="booking-side-note"><CalendarDays size={20} /><span><strong>Flexible scheduling</strong>Send the job details and Dailis will agree a suitable time with you.</span></div><a className="phone-prompt" href={`tel:${PHONE}`}><Phone size={18} /><span>Prefer to talk?<strong>{PHONE}</strong></span></a></div><form className="booking-form" onSubmit={submit}><div className="form-section"><div className="form-section-title"><span>01</span><div><h2>Your details</h2><p>So Dailis knows who to contact.</p></div></div><div className="form-row"><label>Full name<input required value={form.fullName} onChange={event => setForm({ ...form, fullName: event.target.value })} placeholder="Your name" /></label><label>Email address<input required type="email" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" /></label></div><div className="form-row"><label>Phone number<input required value={form.phone} onChange={event => setForm({ ...form, phone: event.target.value })} placeholder="Your phone number" /></label><label>Service<select required value={form.serviceSlug} onChange={event => setForm({ ...form, serviceSlug: event.target.value })}>{serviceOptions.map(service => <option value={service.slug} key={service.slug}>{service.name}</option>)}</select></label></div></div><div className="form-section"><div className="form-section-title"><span>02</span><div><h2>Job details</h2><p>Help us understand what you need. Timing can be agreed after your request.</p></div></div><div className="form-row"><label>Property address <span className="optional">optional</span><input value={form.address} onChange={event => setForm({ ...form, address: event.target.value })} placeholder="Street and town" /></label><label>Postcode <span className="optional">optional</span><input value={form.postcode} onChange={event => setForm({ ...form, postcode: event.target.value })} placeholder="CB1 1AA" /></label></div><label>Tell us about the job <span className="optional">optional</span><textarea rows={5} value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} placeholder="What would you like help with?" /></label><div className="booking-photo-upload"><label className="upload-box"><span className="upload-icon"><Upload size={19} /></span><span><strong>Upload Photos</strong><small>Add photos of your garden (optional)</small></span><input aria-label="Upload Photos" type="file" accept="image/*,.heic,.heif,.avif,.tif,.tiff,.bmp,.svg" multiple onChange={event => { addBookingPhotos(Array.from(event.target.files ?? [])); event.currentTarget.value = ''; }} /></label>{photos.length > 0 && <div className="booking-photo-previews">{photos.map(photo => <div className="booking-photo-preview" key={photo.id}><img src={photo.previewUrl} alt="Selected garden photo" /><button type="button" onClick={() => void removeBookingPhoto(photo)} aria-label="Remove photo"><X size={15} /></button></div>)}</div>}{photoUploadCount > 0 && <progress className="booking-photo-progress" aria-label="Photo upload progress" value={photos.filter(photo => photo.path).length} max={photos.length || 1} />}{(photoActionError || photos.some(photo => photo.failed)) && <div className="error-message">{photoActionError || 'One or more photos could not be uploaded. Remove them or try again.'}</div>}</div></div><div className="form-section"><div className="form-section-title"><span>03</span><div><h2>How did you hear about us?</h2><p>This helps Dailis understand how people find Cambridge Garden.</p></div></div><select required value={form.source} onChange={event => setForm({ ...form, source: event.target.value })}><option value="">Choose one</option>{marketingSources.map(source => <option key={source}>{source}</option>)}</select>{form.source === 'Other' && <input required value={form.sourceOther} onChange={event => setForm({ ...form, sourceOther: event.target.value })} placeholder="Please tell us" />}</div>{state === 'error' && <div className="error-message">We could not send your request. Please check the form and try again, or call Dailis directly.</div>}<div className="booking-submit"><p>By sending this request, you are asking Dailis to review the job. Your appointment is only confirmed once Dailis approves it.</p><Button type="submit" disabled={state === 'sending'}>{state === 'sending' ? <><LoaderCircle className="spin" size={17} /> Sending request</> : <>Send booking request <ArrowUpRight size={17} /></>}</Button></div></form></div></section>;
}

function MarqueeRow({ children }: { children: React.ReactNode }) {
  return <div className="marquee"><div className="marquee-track"><div className="marquee-group">{children}</div><div className="marquee-group" aria-hidden="true">{children}</div></div></div>;
}

function ProjectCard({ project }: { project: Project }) {
  const image = projectCoverPath(project);
  return <button className="project-card" onClick={() => navigate(`/our-work/${project.id}`)}><div className="project-card-image"><img src={assetForProject(image)} alt={project.title} /><span>{project.display_type}</span></div><div className="project-card-body"><div><p className="project-service">{project.services?.name ?? 'Cambridge Garden project'}</p><h3>{project.title}</h3><p>{project.description}</p></div><ArrowUpRight size={19} /></div></button>;
}

function ProjectShare({ project }: { project: Project }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const projectUrl = `${window.location.origin}/our-work/${project.id}`;
  const shareText = `${project.title} | Cambridge Garden`;
  const copyLink = async () => {
    await navigator.clipboard.writeText(projectUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };
  const openShareWindow = (url: string) => window.open(url, '_blank', 'noopener,noreferrer,width=640,height=620');
  const shareProject = async () => {
    if (navigator.share) {
      await navigator.share({ title: shareText, text: project.description, url: projectUrl });
      return;
    }
    await copyLink();
  };
  return <div className="project-share">
    <button className="button button-outline project-share-trigger" onClick={() => setOpen(current => !current)} aria-expanded={open} aria-haspopup="true"><Share2 size={17} /> Share this project</button>
    {open && <div className="project-share-panel" role="menu">
      <button onClick={() => void copyLink()} role="menuitem"><Copy size={16} /> {copied ? 'Link copied' : 'Copy project link'}</button>
      <button onClick={() => void shareProject()} role="menuitem"><Share2 size={16} /> Share from your device</button>
      <button onClick={() => openShareWindow(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(projectUrl)}`)} role="menuitem">Share on Facebook</button>
      <button onClick={() => openShareWindow(`https://wa.me/?text=${encodeURIComponent(`${shareText} ${projectUrl}`)}`)} role="menuitem">Share on WhatsApp</button>
      <a href={`mailto:?subject=${encodeURIComponent(shareText)}&body=${encodeURIComponent(`${project.description}\n\n${projectUrl}`)}`} role="menuitem"><Mail size={16} /> Share by email</a>
    </div>}
  </div>;
}

function OurWork({ projects }: { projects: Project[] }) {
  return <><PageIntro eyebrow="Our work" title={<>Outdoor spaces,<br /><em>better cared for.</em></>} body="A selection of completed Cambridge Garden projects. More work will be added here as projects are published." image={PATIO_IMAGE} /><section className="section"><div className="container"><div className="section-heading"><div><SectionEyebrow>Completed projects</SectionEyebrow><h2>Before, after,<br /><em>and everything between.</em></h2></div></div>{projects.length ? <MarqueeRow>{projects.map(project => <ProjectCard key={project.id} project={project} />)}</MarqueeRow> : <div className="public-empty"><ImagePlus size={24} /><h3>Our work gallery is growing.</h3><p>Dailis's latest completed projects will appear here soon.</p><Button onClick={() => navigate('/book')}>Start a project <ArrowUpRight size={17} /></Button></div>}</div></section></>;
}

function ProjectDetails({ project, loading }: { project: Project | null; loading: boolean }) {
  if (loading) return <section className="section project-loading"><div className="container public-empty"><LoaderCircle className="spin" size={28} /><p>Loading project</p></div></section>;
  if (!project) return <section className="section"><div className="container public-empty"><h1>Project not found</h1><Button onClick={() => navigate('/our-work')}>Back to our work</Button></div></section>;
  const before = project.project_images?.filter(image => image.image_type === 'before') ?? [];
  const after = project.project_images?.filter(image => image.image_type === 'after') ?? [];
  const gallery = projectGalleryImages(project);
  return <><PageIntro eyebrow={project.services?.name ?? 'Cambridge Garden project'} title={<>{project.title}<br /><em>{project.location}</em></>} body={project.description} image={assetForProject(projectCoverPath(project))} /><section className="section"><div className="container project-detail-grid"><div><SectionEyebrow>Project story</SectionEyebrow><h2>A garden made<br /><em>more usable.</em></h2><p className="lead">{project.description}</p><p>Every Cambridge Garden project starts with a clear conversation about what needs doing and ends with an outdoor space that feels easier to enjoy.</p><div className="project-detail-actions"><Button onClick={() => navigate(`/book?service=${project.services?.slug ?? ''}`)}>Plan something similar <ArrowUpRight size={17} /></Button><ProjectShare project={project} /></div></div><div className="detail-gallery">{project.display_type === 'Before & After' && before.length && after.length ? <div className="before-after-grid">{before.map((image, index) => <ComparisonSlider key={image.id} before={assetForProject(image.storage_path)} after={assetForProject(after[index]?.storage_path ?? after[0].storage_path)} title={project.title} />)}</div> : <div className="detail-image-grid">{(gallery.length ? gallery : project.project_images ?? []).map(image => <img key={image.id} src={assetForProject(image.storage_path)} alt={project.title} />)}</div>}</div></div></section></>;
}

function ComparisonSlider({ before, after, title }: { before: string; after: string; title: string }) {
  const [position, setPosition] = useState(50);
  return <div className="comparison-slider"><img src={after} alt={`${title} after work`} /><div className="comparison-slider-before" style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}><img src={before} alt={`${title} before work`} /></div><div className="comparison-slider-divider" style={{ left: `${position}%` }} /><span className="comparison-label comparison-label-before">Before</span><span className="comparison-label comparison-label-after">After</span><input aria-label="Compare before and after images" type="range" min="0" max="100" value={position} onChange={event => setPosition(Number(event.target.value))} /></div>;
}

function AdminLogin({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setMessage('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setMessage('Those sign-in details were not recognised.'); else onAuthenticated();
    setBusy(false);
  };
  return <section className="admin-login"><div className="admin-login-card"><div className="login-mark"><ShieldCheck size={25} /></div><SectionEyebrow>Cambridge Garden admin</SectionEyebrow><h1>Welcome back.</h1><p>Manage bookings, projects, and your public website.</p><form onSubmit={submit}><label>Email address<input required type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="daniel@example.com" /></label><label>Password<input required minLength={8} type="password" value={password} onChange={event => setPassword(event.target.value)} placeholder="At least 8 characters" /></label>{message && <div className="error-message">{message}</div>}<Button type="submit" disabled={busy}>{busy ? <><LoaderCircle className="spin" size={17} /> Working</> : <>Sign in <ArrowUpRight size={17} /></>}</Button></form></div></section>;
}

function AdminApp({ settings, services }: { settings: WebsiteSettings | null; services: Service[] }) {
  const [sessionReady, setSessionReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [tab, setTab] = useState<'overview' | 'bookings' | 'projects' | 'services' | 'areas' | 'settings'>('overview');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [areas, setAreas] = useState<ServiceArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [adminError, setAdminError] = useState('');
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [bookingPhotos, setBookingPhotos] = useState<string[]>([]);
  const [projectForm, setProjectForm] = useState({ id: '', title: '', serviceId: services[0]?.id ?? '', description: '', location: 'Cambridge', date: '', displayType: 'Gallery Only' as Project['display_type'], published: false, showOnHome: false });
  const [beforeFiles, setBeforeFiles] = useState<File[]>([]);
  const [afterFiles, setAfterFiles] = useState<File[]>([]);
  const [galleryFiles, setGalleryFiles] = useState<File[]>([]);
  const projectImageUploadsRef = useRef<UploadedProjectImage[]>([]);
  const projectImageUploadTasks = useRef(new Map<File, Partial<Record<ProjectImage['image_type'], Promise<UploadedProjectImage>>>>());
  const projectGalleryFilesRef = useRef<File[]>([]);
  const [projectImageUploadCount, setProjectImageUploadCount] = useState(0);
  const [projectImageUploadError, setProjectImageUploadError] = useState('');
  const [projectPublishing, setProjectPublishing] = useState(false);
  const projectPublishingRef = useRef(false);
  const projectFileSelectionRevision = useRef<Record<ProjectImage['image_type'], number>>({ before: 0, after: 0, gallery: 0 });
  const [settingsForm, setSettingsForm] = useState({ businessName: settings?.business_name ?? 'Dailis Cambridge Garden Services', ownerName: settings?.owner_name ?? 'Dailis', phone: settings?.phone ?? PHONE, email: settings?.email ?? EMAIL, location: settings?.location ?? 'Cambridge, United Kingdom' });
  const [adminNotice, setAdminNotice] = useState('');

  const loadAdmin = async () => {
    setLoading(true); setAdminError('');
    const { data: admin } = await supabase.rpc('is_admin');
    if (!admin) { setIsAdmin(false); setSessionReady(true); setLoading(false); return; }
    setIsAdmin(true);
    const [bookingResult, projectResult, messageResult, areaResult] = await Promise.all([
      supabase.from('bookings').select('*, services(name, slug)').order('created_at', { ascending: false }),
      supabase.from('projects').select('*, services(name, slug), project_images(*)').order('created_at', { ascending: false }),
      supabase.from('contact_messages').select('*').order('created_at', { ascending: false }),
      supabase.from('service_areas').select('*').order('display_order'),
    ]);
    if (bookingResult.error || projectResult.error || messageResult.error || areaResult.error) setAdminError('Some dashboard data could not be loaded. Please refresh and try again.');
    setBookings((bookingResult.data ?? []) as Booking[]);
    setProjects((projectResult.data ?? []) as Project[]);
    setMessages((messageResult.data ?? []) as ContactMessage[]);
    setAreas((areaResult.data ?? []) as ServiceArea[]);
    setSessionReady(true); setLoading(false);
  };
  useEffect(() => { void loadAdmin(); }, []);
  const stats = useMemo(() => ({ total: bookings.length, new: bookings.filter(item => item.status === 'New').length, pending: bookings.filter(item => item.status === 'Pending').length, confirmed: bookings.filter(item => item.status === 'Confirmed').length, completed: bookings.filter(item => item.status === 'Completed').length, cancelled: bookings.filter(item => item.status === 'Cancelled').length }), [bookings]);
  const sourceStats = useMemo(() => marketingSources.map(source => ({ source, count: bookings.filter(booking => booking.marketing_source === source).length })).sort((a, b) => b.count - a.count), [bookings]);
  const updateBooking = async (booking: Booking, updates: Partial<Booking>) => {
    const { error } = await supabase.from('bookings').update(updates).eq('id', booking.id);
    if (error) { setAdminNotice('That booking could not be updated.'); return; }
    setBookings(current => current.map(item => item.id === booking.id ? { ...item, ...updates } : item));
    setSelectedBooking(current => current?.id === booking.id ? { ...current, ...updates } : current);
    setAdminNotice('Booking updated.');
  };
  const openBooking = async (booking: Booking) => {
    setSelectedBooking(booking); setBookingPhotos([]);
    const { data, error } = await supabase.from('booking_photos').select('*').eq('booking_id', booking.id);
    if (error) {
      console.error('booking photos could not be loaded', error);
      setAdminNotice('Customer photos could not be loaded. Please try again.');
      return;
    }
    const photos = (data ?? []) as BookingPhoto[];
    const urls = await Promise.all(photos.map(photo => supabase.storage.from('booking-photos').createSignedUrl(photo.storage_path, 3600)));
    setBookingPhotos(urls.map(item => item.data?.signedUrl).filter((url): url is string => Boolean(url)));
    if (urls.some(item => item.error)) {
      console.error('one or more booking photo links could not be created', urls.filter(item => item.error).map(item => item.error));
      setAdminNotice('Some customer photos could not be displayed. Please try again.');
    } else {
      setAdminNotice('');
    }
  };
  const deleteBooking = async (booking: Booking) => {
    if (!window.confirm(`Delete booking ${booking.reference}? This cannot be undone.`)) return;
    const { error } = await supabase.from('bookings').delete().eq('id', booking.id);
    if (!error) { setBookings(current => current.filter(item => item.id !== booking.id)); setSelectedBooking(null); setAdminNotice('Booking deleted.'); }
  };
  const uploadProjectFile = (file: File, type: ProjectImage['image_type'], revision: number): Promise<UploadedProjectImage> => {
    const uploaded = projectImageUploadsRef.current.find(item => item.file === file && item.image_type === type);
    if (uploaded) return Promise.resolve(uploaded);
    const tasks = projectImageUploadTasks.current.get(file) ?? {};
    if (tasks[type]) return tasks[type]!;
    setProjectImageUploadCount(count => count + 1);
    const task = (async () => {
      const optimised = await optimiseImage(file, 14_500_000);
      const name = optimised.name.toLowerCase().replace(/[^a-z0-9.-]+/g, '-');
      const path = `pending/${crypto.randomUUID()}-${name}`;
      const result = await supabase.storage.from('project-images').upload(path, optimised, { upsert: false, contentType: optimised.type });
      if (result.error) throw result.error;
      const image = { file, image_type: type, storage_path: path };
      const stillSelected = type !== 'gallery' || projectGalleryFilesRef.current.some(selected => sameFile(selected, file));
      if (projectFileSelectionRevision.current[type] !== revision || !stillSelected) {
        const { error } = await supabase.storage.from('project-images').remove([path]);
        if (error) {
          console.error('stale project image cleanup failed', error);
          setProjectImageUploadError('A removed image could not be cleaned up. Please try again.');
        }
        return image;
      }
      projectImageUploadsRef.current = [...projectImageUploadsRef.current.filter(item => item.file !== file || item.image_type !== type), image];
      return image;
    })().catch(error => {
      setProjectImageUploadError('One or more images could not be uploaded. Your selections are kept; try again.');
      throw error;
    }).finally(() => {
      const currentTasks = projectImageUploadTasks.current.get(file);
      if (currentTasks) {
        delete currentTasks[type];
        if (!Object.keys(currentTasks).length) projectImageUploadTasks.current.delete(file);
      }
      setProjectImageUploadCount(count => Math.max(0, count - 1));
    });
    tasks[type] = task;
    projectImageUploadTasks.current.set(file, tasks);
    return task;
  };
  const uploadProjectFiles = (files: File[], type: ProjectImage['image_type']) => {
    const revision = projectFileSelectionRevision.current[type];
    return mapWithConcurrency(files, 3, file => uploadProjectFile(file, type, revision));
  };
  const selectProjectFiles = (type: ProjectImage['image_type'], files: File[]) => {
    if (type === 'gallery') {
      const additions = files.filter(file => !projectGalleryFilesRef.current.some(selected => sameFile(selected, file)));
      if (!additions.length) return;
      projectGalleryFilesRef.current = appendUniqueFiles(projectGalleryFilesRef.current, additions);
      setProjectImageUploadError('');
      void uploadProjectFiles(additions, type).catch(error => console.error('project image upload failed', error));
      return;
    }
    projectFileSelectionRevision.current[type] += 1;
    const discarded = projectImageUploadsRef.current.filter(item => item.image_type === type && !item.row);
    projectImageUploadsRef.current = projectImageUploadsRef.current.filter(item => item.image_type !== type);
    setProjectImageUploadError('');
    if (discarded.length) {
      void supabase.storage.from('project-images').remove(discarded.map(item => item.storage_path)).then(({ error }) => {
        if (error) console.error('unused project image cleanup failed', error);
      });
    }
    void uploadProjectFiles(files, type).catch(error => console.error('project image upload failed', error));
  };
  const removeSelectedProjectFile = (type: ProjectImage['image_type'], file: File) => {
    if (type === 'gallery') projectGalleryFilesRef.current = projectGalleryFilesRef.current.filter(selected => !sameFile(selected, file));
    const uploaded = projectImageUploadsRef.current.find(image => image.image_type === type && sameFile(image.file, file) && !image.row);
    projectImageUploadsRef.current = projectImageUploadsRef.current.filter(image => image.image_type !== type || !sameFile(image.file, file) || Boolean(image.row));
    if (uploaded) {
      void supabase.storage.from('project-images').remove([uploaded.storage_path]).then(({ error }) => {
        if (error) {
          console.error('removed project image cleanup failed', error);
          setProjectImageUploadError('A selected image could not be removed. Please try again.');
        }
      });
    }
  };
  const saveProject = async (event: FormEvent) => {
    event.preventDefault();
    if (projectPublishingRef.current) return;
    projectPublishingRef.current = true;
    setProjectPublishing(true);
    setAdminNotice('');
    try {
      const form = projectForm;
      const imageTypes: ProjectImage['image_type'][] = form.displayType === 'Before & After' ? ['before', 'after'] : ['gallery'];
      const selectedFiles: Record<ProjectImage['image_type'], File[]> = { before: beforeFiles, after: afterFiles, gallery: galleryFiles };
      const uploadedImages = (await Promise.all(imageTypes.map(type => uploadProjectFiles(selectedFiles[type], type)))).flat();
      setProjectImageUploadError('');
      const existing = projects.find(project => project.id === form.id);
      const existingImageCount = existing?.project_images?.length ?? projectImageUploadsRef.current.filter(item => item.row).length;
      const existingGalleryImages = existing ? projectGalleryImages(existing) : [];
      const coverPath = form.displayType === 'Gallery Only'
        ? existingGalleryImages[0]?.storage_path ?? uploadedImages.find(image => image.image_type === 'gallery')?.storage_path ?? existing?.cover_image_path ?? null
        : uploadedImages[0]?.storage_path ?? existing?.cover_image_path ?? null;
      const projectId = form.id;
      const payload = { title: form.title, service_id: form.serviceId, description: form.description, location: form.location, project_date: form.date || null, display_type: form.displayType, cover_image_path: coverPath, is_published: existing?.is_published ?? false, show_on_home: form.showOnHome };
      let savedProjectData: Project;
      if (projectId) {
        const result = await supabase.from('projects').update(payload).eq('id', projectId).select('*').single();
        if (result.error) throw result.error;
        savedProjectData = result.data as Project;
      } else {
        const result = await supabase.from('projects').insert(payload).select('*').single();
        if (result.error) throw result.error;
        savedProjectData = result.data as Project;
        setProjectForm(current => ({ ...current, id: savedProjectData.id }));
      }
      const newImages = uploadedImages.filter(image => !image.row);
      let insertedImages: ProjectImage[] = [];
      if (newImages.length) {
        const nextOrder: Record<ProjectImage['image_type'], number> = {
          before: existingImageCount,
          after: existingImageCount,
          gallery: existingGalleryImages.reduce((next, image) => Math.max(next, image.sort_order + 1), 0),
        };
        const rows = newImages.map(image => {
          const sortOrder = nextOrder[image.image_type]++;
          return { project_id: savedProjectData.id, image_type: image.image_type, storage_path: image.storage_path, sort_order: sortOrder, pair_key: image.image_type === 'gallery' ? null : String(sortOrder) };
        });
        const result = await supabase.from('project_images').insert(rows).select('*');
        if (result.error) throw result.error;
        insertedImages = result.data as ProjectImage[];
        const insertedByPath = new Map(insertedImages.map(image => [image.storage_path, image]));
        projectImageUploadsRef.current = projectImageUploadsRef.current.map(image => {
          const insertedImage = insertedByPath.get(image.storage_path);
          return insertedImage ? { ...image, row: insertedImage } : image;
        });
      }
      if (savedProjectData.is_published !== form.published) {
        const result = await supabase.from('projects').update({ is_published: form.published }).eq('id', savedProjectData.id).select('*').single();
        if (result.error) throw result.error;
        savedProjectData = result.data as Project;
      }
      const allProjectImages = [...(existing?.project_images ?? []), ...projectImageUploadsRef.current.flatMap(image => image.row ? [image.row] : [])];
      const updatedProject: Project = {
        ...savedProjectData,
        services: services.find(service => service.id === savedProjectData.service_id) ? {
          name: services.find(service => service.id === savedProjectData.service_id)!.name,
          slug: services.find(service => service.id === savedProjectData.service_id)!.slug,
        } : null,
        project_images: [...new Map([...allProjectImages, ...insertedImages].map(image => [image.id, image])).values()],
      };
      setProjects(current => current.some(project => project.id === updatedProject.id)
        ? current.map(project => project.id === updatedProject.id ? updatedProject : project)
        : [updatedProject, ...current]);
      setBeforeFiles([]); setAfterFiles([]); setGalleryFiles([]); projectGalleryFilesRef.current = []; setProjectForm({ id: '', title: '', serviceId: services[0]?.id ?? '', description: '', location: 'Cambridge', date: '', displayType: 'Gallery Only', published: false, showOnHome: false });
      projectImageUploadsRef.current = [];
      setProjectImageUploadError('');
      setAdminNotice(form.published ? 'Project published successfully' : 'Project saved successfully.');
    } catch (error) {
      console.error('project save failed', error);
      setAdminNotice('Project could not be saved. Your details and uploaded images are kept; please try again.');
    } finally {
      projectPublishingRef.current = false;
      setProjectPublishing(false);
    }
  };
  const editProject = (project: Project) => setProjectForm({ id: project.id, title: project.title, serviceId: project.service_id, description: project.description, location: project.location, date: project.project_date ?? '', displayType: project.display_type, published: project.is_published, showOnHome: project.show_on_home });
  const deleteProject = async (project: Project) => { if (!window.confirm(`Delete ${project.title}?`)) return; const result = await supabase.from('projects').delete().eq('id', project.id); if (!result.error) { await supabase.storage.from('project-images').remove((project.project_images ?? []).map(image => image.storage_path)); setProjects(current => current.filter(item => item.id !== project.id)); setAdminNotice('Project deleted.'); } };
  const saveSettings = async (event: FormEvent) => { event.preventDefault(); const result = await supabase.from('website_settings').update({ business_name: settingsForm.businessName, owner_name: settingsForm.ownerName, phone: settingsForm.phone, email: settingsForm.email, location: settingsForm.location }).eq('id', true); setAdminNotice(result.error ? 'Settings could not be saved.' : 'Website details saved.'); };
  const uploadLogo = async (file: File) => { const name = `logo/${Date.now()}-${file.name.toLowerCase().replace(/[^a-z0-9.-]+/g, '-')}`; const upload = await supabase.storage.from('site-assets').upload(name, file, { upsert: false, contentType: file.type }); if (!upload.error) { await supabase.from('website_settings').update({ logo_path: name }).eq('id', true); setAdminNotice('Logo updated across the website.'); } };
  if (!sessionReady || loading) return <section className="admin-loading"><LoaderCircle className="spin" size={26} /><p>Loading your dashboard</p></section>;
  if (!isAdmin) return <AdminLogin onAuthenticated={() => void loadAdmin()} />;
  return <div className="admin-shell"><aside className="admin-sidebar"><div className="admin-side-brand"><span className="admin-logo-mark"><Leaf size={20} /></span><span><strong>Cambridge Garden</strong><small>Admin workspace</small></span></div><div className="admin-nav"><button className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}><BarChart3 size={18} /> Overview</button><button className={tab === 'bookings' ? 'active' : ''} onClick={() => setTab('bookings')}><CalendarDays size={18} /> Bookings{stats.new > 0 && <b>{stats.new}</b>}</button><button className={tab === 'projects' ? 'active' : ''} onClick={() => setTab('projects')}><ImagePlus size={18} /> Our work</button><button className={tab === 'services' ? 'active' : ''} onClick={() => setTab('services')}><Sparkles size={18} /> Services</button><button className={tab === 'areas' ? 'active' : ''} onClick={() => setTab('areas')}><MapPin size={18} /> Service areas</button><button className={tab === 'settings' ? 'active' : ''} onClick={() => setTab('settings')}><Settings size={18} /> Website settings</button></div><div className="admin-side-footer"><button onClick={() => navigate('/')}><ArrowLeft size={16} /> View website</button><button onClick={() => void supabase.auth.signOut().then(() => navigate('/admin'))}><LockKeyhole size={16} /> Sign out</button></div></aside><main className="admin-main"><div className="admin-topbar"><div><p className="admin-kicker">Cambridge Garden / {tab}</p><h1>{tab === 'overview' ? 'Good morning, Dailis.' : tab === 'bookings' ? 'Booking requests' : tab === 'projects' ? 'Our work' : tab === 'services' ? 'Services' : tab === 'areas' ? 'Service areas' : 'Website settings'}</h1></div><div className="admin-top-actions"><span className="admin-status"><span /> Live website</span><button onClick={() => void loadAdmin()} aria-label="Refresh dashboard"><LoaderCircle size={18} /></button></div></div>{adminNotice && <div className="admin-notice"><Check size={16} /> {adminNotice}<button onClick={() => setAdminNotice('')}><X size={15} /></button></div>}{adminError && <div className="error-message">{adminError}</div>}{tab === 'overview' && <AdminOverview stats={stats} bookings={bookings} sourceStats={sourceStats} projects={projects} messages={messages} onOpenBooking={booking => { setTab('bookings'); void openBooking(booking); }} />}{tab === 'bookings' && <AdminBookings bookings={bookings} selectedBooking={selectedBooking} bookingPhotos={bookingPhotos} onOpen={booking => void openBooking(booking)} onUpdate={updateBooking} onDelete={booking => void deleteBooking(booking)} />}{tab === 'projects' && <AdminProjects projects={projects} services={services} form={projectForm} setForm={setProjectForm} beforeFiles={beforeFiles} setBeforeFiles={setBeforeFiles} afterFiles={afterFiles} setAfterFiles={setAfterFiles} galleryFiles={galleryFiles} setGalleryFiles={setGalleryFiles} uploadCount={projectImageUploadCount} uploadError={projectImageUploadError} publishing={projectPublishing} onFilesSelected={selectProjectFiles} onRemoveSelectedFile={removeSelectedProjectFile} onSave={saveProject} onEdit={editProject} onDelete={project => void deleteProject(project)} onProjectImagesChanged={updatedProject => setProjects(current => current.map(project => project.id === updatedProject.id ? updatedProject : project))} />}{tab === 'services' && <AdminServices services={services} onSaved={() => void loadAdmin()} onNotice={setAdminNotice} />}{tab === 'areas' && <AdminAreas areas={areas} onSaved={() => void loadAdmin()} onNotice={setAdminNotice} />}{tab === 'settings' && <AdminSettings settingsForm={settingsForm} setSettingsForm={setSettingsForm} onSave={saveSettings} onLogo={uploadLogo} />}</main></div>;
}

function AdminOverview({ stats, bookings, sourceStats, projects, messages, onOpenBooking }: { stats: { total: number; new: number; pending: number; confirmed: number; completed: number; cancelled: number }; bookings: Booking[]; sourceStats: { source: string; count: number }[]; projects: Project[]; messages: ContactMessage[]; onOpenBooking: (booking: Booking) => void }) {
  return <div className="admin-content"><div className="stats-grid"><StatCard label="Total bookings" value={stats.total} icon={<CalendarDays />} /><StatCard label="New requests" value={stats.new} icon={<Sparkles />} accent /><StatCard label="Confirmed" value={stats.confirmed} icon={<Check />} /><StatCard label="Completed jobs" value={stats.completed} icon={<Leaf />} /></div><div className="admin-overview-grid"><section className="admin-panel"><div className="panel-heading"><div><p className="panel-kicker">Needs your attention</p><h2>Latest booking requests</h2></div><span>{stats.new} new</span></div>{bookings.slice(0, 5).map(booking => <button className="booking-row" onClick={() => onOpenBooking(booking)} key={booking.id}><span className="booking-avatar">{booking.full_name.charAt(0)}</span><span className="booking-row-main"><strong>{booking.full_name}</strong><small>{booking.services?.name ?? 'Service request'} · {booking.preferred_date ? new Date(booking.preferred_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'Date to be agreed'}</small></span><span className={`status-pill status-${booking.status.toLowerCase()}`}>{booking.status}</span><ArrowRight size={16} /></button>)}{!bookings.length && <div className="panel-empty">Your new booking requests will appear here.</div>}</section><section className="admin-panel"><div className="panel-heading"><div><p className="panel-kicker">Where customers find you</p><h2>Marketing sources</h2></div><BarChart3 size={19} /></div><div className="source-list">{sourceStats.slice(0, 6).map(item => <div className="source-row" key={item.source}><span>{item.source}</span><div className="source-bar"><i style={{ width: `${bookings.length ? Math.max((item.count / bookings.length) * 100, item.count ? 6 : 0) : 0}%` }} /></div><strong>{item.count}</strong></div>)}{!bookings.length && <div className="panel-empty">Analytics will populate as bookings arrive.</div>}</div></section></div><div className="admin-overview-grid"><section className="admin-panel"><div className="panel-heading"><div><p className="panel-kicker">Published automatically</p><h2>Project library</h2></div><span>{projects.length} total</span></div><div className="mini-project-list">{projects.slice(0, 4).map(project => <div key={project.id}><img src={assetForProject(project.cover_image_path ?? project.project_images?.[0]?.storage_path ?? null)} alt="" /><span><strong>{project.title}</strong><small>{project.is_published ? 'Published' : 'Draft'} · {project.services?.name}</small></span><span className={project.is_published ? 'published-dot' : 'draft-dot'} /></div>)}{!projects.length && <div className="panel-empty">Add your first completed project to start the gallery.</div>}</div></section><section className="admin-panel quick-actions"><div className="panel-heading"><div><p className="panel-kicker">Shortcuts</p><h2>Keep things moving</h2></div></div><button onClick={() => navigate('/book')}><Plus size={17} /> View the customer booking form</button><button onClick={() => navigate('/our-work')}><ArrowUpRight size={17} /> View the public gallery</button><div className="message-count"><MessageCircle size={17} /><span><strong>{messages.filter(message => !message.is_read).length}</strong> unread contact messages</span></div></section></div></div>;
}

function StatCard({ label, value, icon, accent = false }: { label: string; value: number; icon: React.ReactNode; accent?: boolean }) { return <div className={accent ? 'stat-card stat-accent' : 'stat-card'}><span className="stat-icon">{icon}</span><span className="stat-label">{label}</span><strong>{value}</strong><small>Live database total</small></div>; }

function AdminBookings({ bookings, selectedBooking, bookingPhotos, onOpen, onUpdate, onDelete }: { bookings: Booking[]; selectedBooking: Booking | null; bookingPhotos: string[]; onOpen: (booking: Booking) => void; onUpdate: (booking: Booking, updates: Partial<Booking>) => void; onDelete: (booking: Booking) => void }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const filtered = bookings.filter(booking => (filter === 'All' || booking.status === filter) && `${booking.full_name} ${booking.reference} ${booking.email}`.toLowerCase().includes(search.toLowerCase()));
  return <div className="admin-content"><div className="admin-toolbar"><div className="search-input"><Search size={17} /><input placeholder="Search bookings" value={search} onChange={event => setSearch(event.target.value)} /></div><select value={filter} onChange={event => setFilter(event.target.value)}><option>All</option>{statusOptions.map(status => <option key={status}>{status}</option>)}</select></div><div className="booking-management-grid"><section className="admin-panel booking-table-panel"><div className="table-heading"><span>{filtered.length} booking{filtered.length === 1 ? '' : 's'}</span><span>Newest first</span></div><div className="booking-table">{filtered.map(booking => <button className={selectedBooking?.id === booking.id ? 'booking-table-row selected' : 'booking-table-row'} key={booking.id} onClick={() => onOpen(booking)}><span className="booking-row-main"><strong>{booking.full_name}</strong><small>{booking.reference} · {booking.services?.name ?? 'Service'}</small></span><span><strong>{booking.preferred_date ? new Date(booking.preferred_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'To be agreed'}</strong><small>{booking.preferred_time ?? 'Flexible'}</small></span><span className={`status-pill status-${booking.status.toLowerCase()}`}>{booking.status}</span></button>)}{!filtered.length && <div className="panel-empty">No bookings match your search.</div>}</div></section>{selectedBooking ? <section className="admin-panel booking-detail"><div className="detail-top"><div><p className="panel-kicker">{selectedBooking.reference}</p><h2>{selectedBooking.full_name}</h2></div><button onClick={() => onDelete(selectedBooking)} className="icon-danger" aria-label="Delete booking"><Trash2 size={17} /></button></div><div className="booking-detail-meta"><a href={`mailto:${selectedBooking.email}`}><Mail size={15} /> {selectedBooking.email}</a><a href={`tel:${selectedBooking.phone}`}><Phone size={15} /> {selectedBooking.phone}</a><span><CalendarDays size={15} /> {selectedBooking.preferred_date ? new Date(selectedBooking.preferred_date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'Appointment date to be agreed'}</span></div><label>Booking status<select value={selectedBooking.status} onChange={event => onUpdate(selectedBooking, { status: event.target.value as Booking['status'] })}>{statusOptions.map(status => <option key={status}>{status}</option>)}</select></label><div className="detail-fields"><div><small>Service</small><strong>{selectedBooking.services?.name}</strong></div><div><small>Preferred time</small><strong>{selectedBooking.preferred_time ?? 'No preference'}</strong></div><div><small>Address</small><strong>{selectedBooking.property_address ?? 'Not provided'}{selectedBooking.postcode ? `, ${selectedBooking.postcode}` : ''}</strong></div><div><small>Marketing source</small><strong>{selectedBooking.marketing_source}{selectedBooking.marketing_source_other ? ` — ${selectedBooking.marketing_source_other}` : ''}</strong></div></div><div className="detail-description"><small>Job description</small><p>{selectedBooking.job_description ?? 'No description provided.'}</p></div><label>Internal notes<textarea rows={4} defaultValue={selectedBooking.internal_notes ?? ''} onBlur={event => onUpdate(selectedBooking, { internal_notes: event.target.value })} placeholder="Notes for Dailis only" /></label>{bookingPhotos.length > 0 && <div><small className="field-label">Uploaded photos</small><div className="booking-photo-grid">{bookingPhotos.map(url => <a href={url} target="_blank" rel="noreferrer" key={url}><img src={url} alt="Customer upload" /></a>)}</div></div>}</section> : <section className="admin-panel panel-empty booking-detail-empty"><FileText size={26} /><p>Select a booking to see the full request.</p></section>}</div></div>;
}

function AdminProjects({ projects, services, form, setForm, beforeFiles, setBeforeFiles, afterFiles, setAfterFiles, galleryFiles, setGalleryFiles, uploadCount, uploadError, publishing, onFilesSelected, onRemoveSelectedFile, onSave, onEdit, onDelete, onProjectImagesChanged }: { projects: Project[]; services: Service[]; form: { id: string; title: string; serviceId: string; description: string; location: string; date: string; displayType: Project['display_type']; published: boolean; showOnHome: boolean }; setForm: React.Dispatch<React.SetStateAction<typeof form>>; beforeFiles: File[]; setBeforeFiles: React.Dispatch<React.SetStateAction<File[]>>; afterFiles: File[]; setAfterFiles: React.Dispatch<React.SetStateAction<File[]>>; galleryFiles: File[]; setGalleryFiles: React.Dispatch<React.SetStateAction<File[]>>; uploadCount: number; uploadError: string; publishing: boolean; onFilesSelected: (type: ProjectImage['image_type'], files: File[]) => void; onRemoveSelectedFile: (type: ProjectImage['image_type'], file: File) => void; onSave: (event: FormEvent) => void; onEdit: (project: Project) => void; onDelete: (project: Project) => void; onProjectImagesChanged: (project: Project) => void }) {
  const [imageManagerNotice, setImageManagerNotice] = useState('');
  const moveGalleryImage = async (project: Project, image: ProjectImage, direction: -1 | 1) => {
    const images = projectGalleryImages(project);
    const from = images.findIndex(item => item.id === image.id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= images.length) return;
    const reordered = [...images];
    [reordered[from], reordered[to]] = [reordered[to], reordered[from]];
    const rows = reordered.map((item, index) => ({ ...item, sort_order: index }));
    try {
      const { error } = await supabase.from('project_images').upsert(rows, { onConflict: 'id' });
      if (error) throw error;
      const coverPath = rows[0]?.storage_path ?? null;
      if (coverPath !== project.cover_image_path) {
        const coverUpdate = await supabase.from('projects').update({ cover_image_path: coverPath }).eq('id', project.id);
        if (coverUpdate.error) {
          const rollback = await supabase.from('project_images').upsert(images, { onConflict: 'id' });
          if (rollback.error) console.error('project image order rollback failed', rollback.error);
          throw coverUpdate.error;
        }
      }
      const updatedImages = [...(project.project_images ?? []).filter(item => item.image_type !== 'gallery'), ...rows];
      onProjectImagesChanged({ ...project, cover_image_path: coverPath, project_images: updatedImages });
      setImageManagerNotice('');
    } catch (error) {
      console.error('project gallery reorder failed', error);
      setImageManagerNotice('Image order could not be saved. Please try again.');
    }
  };
  const removeGalleryImage = async (project: Project, image: ProjectImage) => {
    if (!window.confirm('Remove this image from the project gallery?')) return;
    const remaining = projectGalleryImages(project).filter(item => item.id !== image.id);
    const coverPath = projectCoverPath(project) === image.storage_path ? remaining[0]?.storage_path ?? null : project.cover_image_path;
    try {
      if (coverPath !== project.cover_image_path) {
        const coverUpdate = await supabase.from('projects').update({ cover_image_path: coverPath }).eq('id', project.id);
        if (coverUpdate.error) throw coverUpdate.error;
      }
      const result = await supabase.from('project_images').delete().eq('id', image.id).eq('project_id', project.id);
      if (result.error) {
        if (coverPath !== project.cover_image_path) {
          const rollback = await supabase.from('projects').update({ cover_image_path: project.cover_image_path }).eq('id', project.id);
          if (rollback.error) console.error('project cover rollback failed', rollback.error);
        }
        throw result.error;
      }
      const storageResult = await supabase.storage.from('project-images').remove([image.storage_path]);
      onProjectImagesChanged({ ...project, cover_image_path: coverPath, project_images: (project.project_images ?? []).filter(item => item.id !== image.id) });
      setImageManagerNotice(storageResult.error ? 'Image removed from the gallery, but its stored file could not be deleted.' : '');
      if (storageResult.error) console.error('project image storage cleanup failed', storageResult.error);
    } catch (error) {
      console.error('project gallery image removal failed', error);
      setImageManagerNotice('Image could not be removed. Please try again.');
    }
  };
  return <div className="admin-content"><div className="projects-admin-grid">
    <form className="admin-panel project-form" onSubmit={onSave}>
      <div className="panel-heading"><div><p className="panel-kicker">{form.id ? 'Edit project' : 'Add completed work'}</p><h2>{form.id ? 'Update project' : 'New project'}</h2></div><span>{form.id ? 'Editing' : 'New'}</span>{form.id && <button type="button" className="text-link" onClick={() => setForm({ id: '', title: '', serviceId: services[0]?.id ?? '', description: '', location: 'Cambridge', date: '', displayType: 'Gallery Only', published: false, showOnHome: false })}>Clear</button>}</div>
      <label>Project title<input required value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} placeholder="A tidy Cambridge garden" /></label>
      <label>Related service<select required value={form.serviceId} onChange={event => setForm({ ...form, serviceId: event.target.value })}>{services.map(service => <option key={service.id} value={service.id}>{service.name}</option>)}</select></label>
      <div className="form-row"><label>Location<input required value={form.location} onChange={event => setForm({ ...form, location: event.target.value })} placeholder="Cambridge" /></label><label>Project date<input type="date" value={form.date} onChange={event => setForm({ ...form, date: event.target.value })} /></label></div>
      <label>Project description<textarea required rows={5} value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} placeholder="Describe the work and the result" /></label>
      <label>Display type<select value={form.displayType} onChange={event => setForm({ ...form, displayType: event.target.value as Project['display_type'] })} aria-label="Project display type"><option value="Before &amp; After">Before &amp; After — side-by-side comparison</option><option value="Gallery Only">Regular project — one or more images</option></select></label>
      {form.displayType === 'Before & After' ? <><FilePicker label="Before images" files={beforeFiles} setFiles={setBeforeFiles} onFilesSelected={files => onFilesSelected('before', files)} /><FilePicker label="After images" files={afterFiles} setFiles={setAfterFiles} onFilesSelected={files => onFilesSelected('after', files)} /></> : <FilePicker label="Gallery images" files={galleryFiles} setFiles={setGalleryFiles} append onFilesSelected={files => onFilesSelected('gallery', files)} onRemoveFile={file => onRemoveSelectedFile('gallery', file)} />}
      {uploadCount > 0 && <p className="panel-kicker">Optimising and uploading images…</p>}
      {uploadError && <div className="error-message">{uploadError}</div>}
      <label className="publish-toggle"><input type="checkbox" checked={form.published} onChange={event => setForm({ ...form, published: event.target.checked })} /><span><strong>Publish to website</strong><small>Show this project on Our Work and its service page.</small></span></label>
      <label className="publish-toggle"><input type="checkbox" checked={form.showOnHome} onChange={event => setForm({ ...form, showOnHome: event.target.checked })} /><span><strong>Show on homepage</strong><small>Feature this project in the homepage recent-work section.</small></span></label>
      <Button type="submit" disabled={publishing}>{publishing ? <><LoaderCircle className="spin" size={17} /> Publishing...</> : <>{form.published ? 'Save & publish project' : 'Save project'} <ArrowUpRight size={17} /></>}</Button>
    </form>
    <section className="admin-panel project-library"><div className="panel-heading"><div><p className="panel-kicker">Automatic publishing</p><h2>Project library</h2></div><span>{projects.length} projects</span></div>{imageManagerNotice && <p className="error-message">{imageManagerNotice}</p>}{projects.map(project => <div className="project-admin-entry" key={project.id}><div className="project-admin-row"><img src={assetForProject(projectCoverPath(project))} alt="" /><div><strong>{project.title}</strong><small>{project.services?.name} · {project.location}</small></div><span className={project.is_published ? 'published-badge' : 'draft-badge'}>{project.is_published ? 'Published' : 'Draft'}</span><button onClick={() => onEdit(project)} aria-label={`Edit ${project.title}`}><Pencil size={16} /></button><button onClick={() => onDelete(project)} aria-label={`Delete ${project.title}`}><Trash2 size={16} /></button></div>{project.display_type === 'Gallery Only' && <ProjectGalleryManager project={project} onMove={moveGalleryImage} onRemove={removeGalleryImage} />}</div>)}{!projects.length && <div className="panel-empty">Your published and draft projects will appear here.</div>}</section>
  </div></div>;
}

function ProjectGalleryManager({ project, onMove, onRemove }: { project: Project; onMove: (project: Project, image: ProjectImage, direction: -1 | 1) => void; onRemove: (project: Project, image: ProjectImage) => void }) {
  const images = projectGalleryImages(project);
  if (!images.length) return <div className="project-gallery-empty">No gallery images uploaded.</div>;
  return <div className="project-gallery-admin">{images.map((image, index) => <div className="project-gallery-admin-item" key={image.id}><img src={assetForProject(image.storage_path)} alt={`${project.title} image ${index + 1}`} /><div><button type="button" onClick={() => onMove(project, image, -1)} disabled={index === 0} aria-label={`Move image ${index + 1} earlier`}><ChevronUp size={15} /></button><button type="button" onClick={() => onMove(project, image, 1)} disabled={index === images.length - 1} aria-label={`Move image ${index + 1} later`}><ChevronDown size={15} /></button><button type="button" onClick={() => onRemove(project, image)} aria-label={`Remove image ${index + 1}`}><Trash2 size={15} /></button></div></div>)}</div>;
}

function FilePreviewThumbnail({ file, initialUrl }: { file: File; initialUrl: string }) {
  const [src, setSrc] = useState(initialUrl);
  const fallbackRequested = useRef(false);
  const fallbackUrl = useRef<string | null>(null);
  const mounted = useRef(true);
  const createFallback = useCallback(() => {
    if (fallbackRequested.current) return;
    fallbackRequested.current = true;
    void optimiseImage(file, 14_500_000).then(optimised => {
      const url = URL.createObjectURL(optimised);
      if (!mounted.current) {
        URL.revokeObjectURL(url);
        return;
      }
      fallbackUrl.current = url;
      setSrc(url);
    }).catch(error => console.error('image preview conversion failed', error));
  }, [file]);
  useEffect(() => {
    setSrc(initialUrl);
    fallbackRequested.current = false;
  }, [initialUrl]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (fallbackUrl.current) URL.revokeObjectURL(fallbackUrl.current);
    };
  }, []);
  useEffect(() => {
    if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) createFallback();
  }, [file, createFallback]);
  return <img src={src} alt={file.name} onError={createFallback} />;
}

function FilePicker({ label, files, setFiles, single = false, append = false, onFilesSelected, onRemoveFile }: { label: string; files: File[]; setFiles: React.Dispatch<React.SetStateAction<File[]>>; single?: boolean; append?: boolean; onFilesSelected?: (files: File[]) => void; onRemoveFile?: (file: File) => void }) {
  const previews = useMemo(() => files.map(file => ({ file, name: file.name, url: URL.createObjectURL(file) })), [files]);
  useEffect(() => () => previews.forEach(preview => URL.revokeObjectURL(preview.url)), [previews]);
  return <><label className="file-picker"><span><ImagePlus size={18} /><strong>{label}</strong><small>{files.length ? `${files.length} selected` : single ? 'Choose an image' : 'Choose one or more images'}</small></span><input type="file" accept="image/*,.heic,.heif,.avif,.tif,.tiff,.bmp,.svg" multiple={!single} onChange={event => { const selected = Array.from(event.target.files ?? []); setFiles(current => append ? appendUniqueFiles(current, selected) : selected); onFilesSelected?.(selected); event.currentTarget.value = ''; }} /><Upload size={17} /></label>{previews.length > 0 && <div className="file-previews">{previews.map(preview => <div className="file-preview-item" key={preview.url}><FilePreviewThumbnail file={preview.file} initialUrl={preview.url} />{onRemoveFile && <button type="button" onClick={() => { setFiles(current => current.filter(file => file !== preview.file)); onRemoveFile(preview.file); }} aria-label={`Remove ${preview.name}`}><X size={14} /></button>}</div>)}</div>}</>;
}

function AdminServices({ services, onSaved, onNotice }: { services: Service[]; onSaved: () => void; onNotice: (message: string) => void }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [images, setImages] = useState<Record<string, ServiceImage[]>>({});
  const [mainFiles, setMainFiles] = useState<Record<string, File[]>>({});
  const [extraFiles, setExtraFiles] = useState<Record<string, File[]>>({});
  const [busy, setBusy] = useState(false);

  const loadImages = async (serviceId: string) => {
    const { data } = await supabase.from('service_images').select('*').eq('service_id', serviceId).order('sort_order');
    setImages(current => ({ ...current, [serviceId]: (data ?? []) as ServiceImage[] }));
  };

  const openService = (serviceId: string) => {
    if (expanded === serviceId) { setExpanded(null); return; }
    setExpanded(serviceId);
    if (!images[serviceId]) void loadImages(serviceId);
  };

  const replaceMainImage = async (service: Service) => {
    const file = mainFiles[service.id]?.[0];
    if (!file) { onNotice('Choose an image first.'); return; }
    setBusy(true);
    try {
      const optimised = await optimiseImage(file, 9_500_000);
      const name = `services/${service.id}/main-${Date.now()}.${optimised.name.split('.').pop() ?? 'webp'}`;
      const upload = await supabase.storage.from('site-assets').upload(name, optimised, { upsert: false, contentType: optimised.type });
      if (upload.error) throw upload.error;
      const previous = service.image_url && service.image_url.includes('/site-assets/') ? service.image_url.split('/site-assets/')[1] : null;
      const update = await supabase.from('services').update({ image_url: publicAssetUrl('site-assets', name) }).eq('id', service.id);
      if (update.error) throw update.error;
      if (previous) await supabase.storage.from('site-assets').remove([previous]);
      setMainFiles(current => ({ ...current, [service.id]: [] }));
      onNotice(`Main image updated for ${service.name}.`);
      onSaved();
    } catch (error) { console.error('main image upload failed', error); onNotice('The main image could not be updated. Please try again.'); }
    setBusy(false);
  };

  const uploadExtraImages = async (service: Service) => {
    const files = extraFiles[service.id] ?? [];
    if (!files.length) { onNotice('Choose one or more images first.'); return; }
    setBusy(true);
    try {
      const existing = images[service.id] ?? [];
      for (const [index, raw] of files.entries()) {
        const optimised = await optimiseImage(raw, 9_500_000);
        const name = `services/${service.id}/${Date.now()}-${index}-${optimised.name.toLowerCase().replace(/[^a-z0-9.-]+/g, '-')}`;
        const upload = await supabase.storage.from('site-assets').upload(name, optimised, { upsert: false, contentType: optimised.type });
        if (upload.error) throw upload.error;
        const insert = await supabase.from('service_images').insert({ service_id: service.id, storage_path: name, alt_text: `${service.name} in a Cambridge garden`, sort_order: existing.length + index });
        if (insert.error) throw insert.error;
      }
      setExtraFiles(current => ({ ...current, [service.id]: [] }));
      await loadImages(service.id);
      onNotice(`Images added to ${service.name}.`);
      onSaved();
    } catch (error) { console.error('gallery upload failed', error); onNotice('The images could not be uploaded. Please try again.'); }
    setBusy(false);
  };

  const updateImage = async (image: ServiceImage, updates: Partial<ServiceImage>) => {
    const { error } = await supabase.from('service_images').update(updates).eq('id', image.id);
    if (!error) setImages(current => ({ ...current, [image.service_id]: (current[image.service_id] ?? []).map(item => item.id === image.id ? { ...item, ...updates } : item) }));
    else onNotice('The change could not be saved.');
  };

  const moveImage = async (serviceId: string, image: ServiceImage, direction: -1 | 1) => {
    const list = [...(images[serviceId] ?? [])];
    const index = list.findIndex(item => item.id === image.id);
    const swapWith = list[index + direction];
    if (swapWith === undefined) return;
    list[index] = swapWith; list[index + direction] = image;
    setImages(current => ({ ...current, [serviceId]: list }));
    await Promise.all(list.map((item, order) => supabase.from('service_images').update({ sort_order: order }).eq('id', item.id)));
  };

  const deleteImage = async (image: ServiceImage) => {
    if (!window.confirm('Delete this image? This cannot be undone.')) return;
    const remove = await supabase.from('service_images').delete().eq('id', image.id);
    if (!remove.error) {
      await supabase.storage.from('site-assets').remove([image.storage_path]);
      await loadImages(image.service_id);
      onNotice('Image deleted.');
    } else onNotice('The image could not be deleted.');
  };

  const setHeaderChoice = async (service: Service, show: boolean) => {
    setSaving(service.id);
    let headerOrder = service.header_order;
    if (show && !service.show_in_header) headerOrder = Math.max(...services.filter(item => item.show_in_header).map(item => item.header_order), 0) + 1;
    const { error } = await supabase.from('services').update({ show_in_header: show, header_order: headerOrder }).eq('id', service.id);
    setSaving(null);
    if (error) onNotice('The header menu could not be updated.'); else onSaved();
  };

  const moveHeaderService = async (service: Service, direction: -1 | 1) => {
    const list = services.filter(item => item.show_in_header).sort((a, b) => a.header_order - b.header_order);
    const index = list.findIndex(item => item.id === service.id);
    const swapWith = list[index + direction];
    if (swapWith === undefined) return;
    const a = service.header_order, b = swapWith.header_order;
    await Promise.all([supabase.from('services').update({ header_order: b }).eq('id', service.id), supabase.from('services').update({ header_order: a }).eq('id', swapWith.id)]);
    onSaved();
  };

  const setHeaderIcon = async (service: Service, icon: string) => {
    const { error } = await supabase.from('services').update({ header_icon: icon || null }).eq('id', service.id);
    if (error) onNotice('The icon could not be saved.'); else onSaved();
  };

  return <div className="admin-content">
    <div className="admin-panel services-admin">
      <div className="panel-heading"><div><p className="panel-kicker">Public service menu</p><h2>Manage services</h2></div><span>{services.filter(service => service.is_active).length} visible</span></div>
      <p className="admin-helper">Click a service to manage its images. Use the switches to choose which services appear in the header services menu.</p>
      {services.map(service => {
        const serviceImages = images[service.id] ?? [];
        return <div className="service-admin-block" key={service.id}>
          <div className="service-admin-row">
            <button className="service-admin-expand" onClick={() => openService(service.id)} aria-expanded={expanded === service.id}>{expanded === service.id ? <ChevronDown size={17} /> : <ChevronRight size={17} />}<span className="service-admin-icon"><Leaf size={17} /></span><div><strong>{service.name}</strong><small>/{service.slug} · {serviceImages.length} image{serviceImages.length === 1 ? '' : 's'}</small></div></button>
            <div className="service-admin-header-controls">
              {service.show_in_header && <>
                <button className="icon-button" onClick={() => void moveHeaderService(service, -1)} aria-label={`Move ${service.name} up in the header menu`} disabled={saving === service.id}><ChevronUp size={15} /></button>
                <button className="icon-button" onClick={() => void moveHeaderService(service, 1)} aria-label={`Move ${service.name} down in the header menu`} disabled={saving === service.id}><ChevronDown size={15} /></button>
                <select aria-label={`Icon for ${service.name}`} value={service.header_icon ?? ''} onChange={event => void setHeaderIcon(service, event.target.value)}>
                  <option value="">No icon</option>
                  {HEADER_ICON_OPTIONS.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
                </select>
              </>}
              <button className={service.show_in_header ? 'active-toggle is-on' : 'active-toggle'} onClick={() => void setHeaderChoice(service, !service.show_in_header)} disabled={saving === service.id}>{saving === service.id ? <LoaderCircle className="spin" size={15} /> : service.show_in_header ? 'In header menu' : 'Add to header'}</button>
              <button className={service.is_active ? 'active-toggle is-on' : 'active-toggle'} onClick={async () => { setSaving(service.id); await supabase.from('services').update({ is_active: !service.is_active }).eq('id', service.id); setSaving(null); onSaved(); }} disabled={saving === service.id}>{saving === service.id ? <LoaderCircle className="spin" size={15} /> : service.is_active ? 'Visible' : 'Hidden'}</button>
            </div>
          </div>
          {expanded === service.id && <div className="service-admin-images">
            <div className="service-image-main">
              <div className="service-image-current"><img src={service.image_url ?? LAWN_IMAGE} alt={`Current main image for ${service.name}`} /><div><strong>Main featured image</strong><small>Shown on the service card, the service page header, and its menu entry.</small></div></div>
              <FilePicker label="Replace main image" files={mainFiles[service.id] ?? []} setFiles={action => setMainFiles(current => ({ ...current, [service.id]: typeof action === 'function' ? action(current[service.id] ?? []) : action }))} single />
              <Button onClick={() => void replaceMainImage(service)} disabled={busy}>{busy ? <><LoaderCircle className="spin" size={15} /> Uploading</> : <>Save main image <Check size={15} /></>}</Button>
            </div>
            <div className="service-image-extra">
              <FilePicker label="Add gallery images" files={extraFiles[service.id] ?? []} setFiles={action => setExtraFiles(current => ({ ...current, [service.id]: typeof action === 'function' ? action(current[service.id] ?? []) : action }))} />
              <Button onClick={() => void uploadExtraImages(service)} disabled={busy}>{busy ? <><LoaderCircle className="spin" size={15} /> Uploading</> : <>Upload gallery images <Upload size={15} /></>}</Button>
              {serviceImages.length > 0 && <div className="service-image-list">{serviceImages.map((image, index) => <div className="service-image-row" key={image.id}>
                <img src={assetForServiceImage(image.storage_path)} alt={image.alt_text || service.name} />
                <label>ALT text (SEO)<input value={image.alt_text} onChange={event => setImages(current => ({ ...current, [service.id]: serviceImages.map(item => item.id === image.id ? { ...item, alt_text: event.target.value } : item) }))} onBlur={event => void updateImage(image, { alt_text: event.target.value })} placeholder={`Describe the ${service.name.toLowerCase()} image`} /></label>
                <div className="service-image-actions">
                  <button className="icon-button" onClick={() => void moveImage(service.id, image, -1)} disabled={index === 0} aria-label="Move image earlier"><ChevronUp size={15} /></button>
                  <button className="icon-button" onClick={() => void moveImage(service.id, image, 1)} disabled={index === serviceImages.length - 1} aria-label="Move image later"><ChevronDown size={15} /></button>
                  <button className="icon-button icon-danger" onClick={() => void deleteImage(image)} aria-label="Delete image"><Trash2 size={15} /></button>
                </div>
              </div>)}</div>}
              {!serviceImages.length && <div className="panel-empty">No gallery images yet. Upload images to show them on this service's page.</div>}
            </div>
          </div>}
        </div>;
      })}
    </div>
  </div>;
}

function AdminAreas({ areas, onSaved, onNotice }: { areas: ServiceArea[]; onSaved: () => void; onNotice: (message: string) => void }) {
  const [newArea, setNewArea] = useState('');
  const addArea = async (event: FormEvent) => {
    event.preventDefault();
    const name = newArea.trim();
    if (!name) return;
    if (areas.some(area => area.name.toLowerCase() === name.toLowerCase())) { onNotice('That area is already in the list.'); return; }
    const nextOrder = Math.max(...areas.map(area => area.display_order), 0) + 1;
    const insert = await supabase.from('service_areas').insert({ name, display_order: nextOrder, is_published: true });
    if (insert.error) { onNotice('The area could not be added. Please try again.'); return; }
    setNewArea('');
    onNotice(`${name} added to your service areas.`);
    onSaved();
  };
  const toggleArea = async (area: ServiceArea) => {
    const update = await supabase.from('service_areas').update({ is_published: !area.is_published }).eq('id', area.id);
    if (update.error) onNotice('The area could not be updated.'); else onSaved();
  };
  const moveArea = async (area: ServiceArea, direction: -1 | 1) => {
    const list = [...areas].sort((a, b) => a.display_order - b.display_order);
    const index = list.findIndex(item => item.id === area.id);
    const swapWith = list[index + direction];
    if (swapWith === undefined) return;
    const a = area.display_order, b = swapWith.display_order;
    await Promise.all([supabase.from('service_areas').update({ display_order: b }).eq('id', area.id), supabase.from('service_areas').update({ display_order: a }).eq('id', swapWith.id)]);
    onSaved();
  };
  return <div className="admin-content"><div className="admin-panel areas-admin"><div className="panel-heading"><div><p className="panel-kicker">Local SEO</p><h2>Service areas</h2></div><span>{areas.filter(area => area.is_published).length} shown on the website</span></div><p className="admin-helper">These areas appear in the &ldquo;Areas we cover&rdquo; section on the homepage. Switch an area off to hide it without deleting it.</p>{areas.map((area, index) => <div className="area-admin-row" key={area.id}><div><strong>{area.name}</strong><small>Position {index + 1}</small></div><div className="area-admin-controls"><button className="icon-button" onClick={() => void moveArea(area, -1)} disabled={index === 0} aria-label={`Move ${area.name} earlier`}><ChevronUp size={15} /></button><button className="icon-button" onClick={() => void moveArea(area, 1)} disabled={index === areas.length - 1} aria-label={`Move ${area.name} later`}><ChevronDown size={15} /></button><button className={area.is_published ? 'active-toggle is-on' : 'active-toggle'} onClick={() => void toggleArea(area)}>{area.is_published ? 'Shown' : 'Hidden'}</button></div></div>)}{!areas.length && <div className="panel-empty">No areas yet. Add the places you serve below.</div>}<form className="area-add-form" onSubmit={addArea}><input required value={newArea} onChange={event => setNewArea(event.target.value)} placeholder="Add an area, e.g. Waterbeach" aria-label="New area name" /><Button type="submit"><Plus size={15} /> Add area</Button></form></div></div>;
}

function AdminSettings({ settingsForm, setSettingsForm, onSave, onLogo }: { settingsForm: { businessName: string; ownerName: string; phone: string; email: string; location: string }; setSettingsForm: React.Dispatch<React.SetStateAction<typeof settingsForm>>; onSave: (event: FormEvent) => void; onLogo: (file: File) => void }) { return <div className="admin-content"><div className="settings-admin-grid"><form className="admin-panel settings-form" onSubmit={onSave}><div className="panel-heading"><div><p className="panel-kicker">Public details</p><h2>Website settings</h2></div></div><p className="admin-helper">Keep the details visitors see across the website up to date.</p><label>Business name<input value={settingsForm.businessName} onChange={event => setSettingsForm({ ...settingsForm, businessName: event.target.value })} /></label><label>Contact person<input value={settingsForm.ownerName} onChange={event => setSettingsForm({ ...settingsForm, ownerName: event.target.value })} /></label><label>Phone number<input value={settingsForm.phone} onChange={event => setSettingsForm({ ...settingsForm, phone: event.target.value })} /></label><label>Email address<input type="email" value={settingsForm.email} onChange={event => setSettingsForm({ ...settingsForm, email: event.target.value })} /></label><label>Location<input value={settingsForm.location} onChange={event => setSettingsForm({ ...settingsForm, location: event.target.value })} /></label><Button type="submit">Save website details <Check size={17} /></Button></form><div className="admin-panel logo-settings"><div className="panel-heading"><div><p className="panel-kicker">Branding</p><h2>Website logo</h2></div></div><div className="logo-preview"><img src={LOGO_PATH} alt="Current Cambridge Garden logo" /></div><label className="file-picker"><span><Upload size={18} /><strong>Replace logo</strong><small>PNG, JPG, or WEBP</small></span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => { const file = event.target.files?.[0]; if (file) onLogo(file); }} /><Upload size={17} /></label></div></div></div>; }

function ServicePage({ service, services, projects }: { service: Service; services: Service[]; projects: Project[] }) {
  const [gallery, setGallery] = useState<ServiceImage[]>([]);
  useEffect(() => {
    let active = true;
    void (async () => { const { data } = await supabase.from('service_images').select('*').eq('service_id', service.id).order('sort_order'); if (active) setGallery((data ?? []) as ServiceImage[]); })();
    return () => { active = false; };
  }, [service.id]);
  const related = services.filter(item => item.slug !== service.slug).slice(0, 3);
  const serviceProjects = projects.filter(project => project.service_id === service.id);
  return <><PageIntro eyebrow="Cambridge Garden service" title={<>{service.name}<br /><em>in Cambridge.</em></>} body={service.description} image={service.image_url ?? HERO_IMAGE} /><section className="section"><div className="container service-detail-grid"><div><SectionEyebrow>{service.name}</SectionEyebrow><h2>Practical help,<br /><em>properly done.</em></h2><p className="lead">{service.description}</p><p>Whether you need a one-off job or would like to talk about regular maintenance, Dailis can help you work out the right next step for your property.</p><div className="hero-actions"><Button onClick={() => navigate(`/book?service=${service.slug}`)}>Book a service <ArrowUpRight size={17} /></Button><a className="button button-yellow" href={`tel:${PHONE}`}><Phone size={17} /> Call now</a></div></div><div className="benefit-card"><span className="benefit-card-icon"><Leaf size={21} /></span><h3>What you can expect</h3><ul className="check-list">{(service.benefits.length ? service.benefits : ['Friendly, reliable service', 'A clear, free quote', 'A tidy finish']).map(benefit => <li key={benefit}><Check size={17} /> {benefit}</li>)}</ul></div></div></section>{gallery.length > 0 && <section className="section section-muted"><div className="container"><div className="section-heading"><div><SectionEyebrow>Gallery</SectionEyebrow><h2>{service.name}<br /><em>in pictures.</em></h2></div></div><div className="service-gallery-grid">{gallery.map(image => <img key={image.id} src={assetForServiceImage(image.storage_path)} alt={image.alt_text || `${service.name} in a Cambridge garden`} loading="lazy" />)}</div></div></section>}{serviceProjects.length > 0 && <section className="section section-muted"><div className="container"><div className="section-heading"><div><SectionEyebrow>Related work</SectionEyebrow><h2>Recent {service.name.toLowerCase()}<br /><em>projects.</em></h2></div></div><div className="project-grid">{serviceProjects.map(project => <ProjectCard project={project} key={project.id} />)}</div></div></section>}<section className="section faq-section"><div className="container faq-grid"><div><SectionEyebrow>Questions, answered</SectionEyebrow><h2>Good to know<br /><em>before you book.</em></h2></div><div className="faq-list"><Faq question={`What does your ${service.name.toLowerCase()} service include?`} answer={`We will talk through the job before starting so the work is clear. For ${service.name.toLowerCase()}, that usually means a practical, tidy service shaped around your property and the result you want.`} /><Faq question="Can I book a one-off visit?" answer="Yes. One-off jobs are welcome, as are regular maintenance visits. Send a booking request with a little detail and Dailis will get back to you." /><Faq question="Do you cover my part of Cambridge?" answer="Cambridge Garden serves properties across Cambridge. Add your postcode to the booking request so the job can be assessed accurately." /></div></div></section><section className="section related-section"><div className="container"><SectionEyebrow>You might also need</SectionEyebrow><div className="related-grid">{related.map((item, index) => <ServiceCard key={item.slug} service={item} index={index} />)}</div></div></section></>;
}

function Faq({ question, answer }: { question: string; answer: string }) { const [open, setOpen] = useState(false); return <div className={open ? 'faq-item is-open' : 'faq-item'}><button onClick={() => setOpen(!open)}><span>{question}</span>{open ? <ChevronDown size={18} /> : <ChevronRight size={18} />}</button>{open && <p>{answer}</p>}</div>; }

export default function App() {
  const [route, setRoute] = useState(getRoute());
  const [services, setServices] = useState<Service[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [settings, setSettings] = useState<WebsiteSettings | null>(null);
  const [areas, setAreas] = useState<ServiceArea[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [projectLoading, setProjectLoading] = useState(false);
  useEffect(() => { const onPopState = () => setRoute(getRoute()); window.addEventListener('popstate', onPopState); return () => window.removeEventListener('popstate', onPopState); }, []);
  useEffect(() => { const load = async () => { const [serviceResult, projectResult, settingsResult] = await Promise.all([supabase.from('services').select('*').eq('is_active', true).order('display_order'), supabase.from('projects').select('*, services(name, slug), project_images(*)').eq('is_published', true).order('show_on_home', { ascending: false }).order('created_at', { ascending: false }), supabase.from('website_settings').select('*').maybeSingle()]); const areaResult = await supabase.from('service_areas').select('*').eq('is_published', true).order('display_order'); setServices((serviceResult.data ?? []) as Service[]); setProjects((projectResult.data ?? []) as Project[]); setSettings((settingsResult.data ?? null) as WebsiteSettings | null); setAreas((areaResult.data ?? []) as ServiceArea[]); }; void load(); }, []);
  useEffect(() => {
    if (!route.path.startsWith('/our-work/')) { setProject(null); setProjectLoading(false); return; }
    const id = route.path.split('/')[2];
    let active = true;
    setProject(null);
    setProjectLoading(true);
    void (async () => {
      const { data } = await supabase.from('projects').select('*, services(name, slug), project_images(*)').eq('id', id).eq('is_published', true).maybeSingle();
      if (active) { setProject((data ?? null) as Project | null); setProjectLoading(false); }
    })();
    return () => { active = false; };
  }, [route.path]);
  const isAdmin = route.path === '/admin' || route.path.startsWith('/admin/');
  const service = services.find(item => item.slug === route.path.slice(1));
  useEffect(() => {
    const title = isAdmin ? 'Admin dashboard | Dailis Cambridge Garden Services' : service?.seo_title ?? ({
      '/': 'Gardening Services Cambridge | Dailis Cambridge Garden Services',
      '/about': 'About Dailis | Local Gardener in Cambridge',
      '/services': 'Gardening & Garden Maintenance Services in Cambridge',
      '/our-work': 'Our Work | Recent Gardening Projects in Cambridge',
      '/contact': 'Contact Dailis Cambridge Garden Services | Free Quotes',
      '/book': 'Book a Gardening Service in Cambridge | Dailis Cambridge Garden Services',
    }[route.path] ?? 'Dailis Cambridge Garden Services');
    const description = isAdmin ? 'Secure administrator dashboard for Dailis Cambridge Garden Services.' : route.path === '/' ? 'Dailis Cambridge Garden Services offers professional gardening, lawn mowing, hedge cutting, garden clearance, jet washing, fence repairs and painting in Cambridge, UK. Contact us for a free quote.' : route.path === '/about' ? 'Meet Dailis, your local gardener in Cambridge. Friendly, reliable gardening services and garden maintenance for homes across Cambridge and nearby villages.' : route.path === '/services' ? 'Professional gardening services in Cambridge: lawn mowing, hedge cutting, garden clearance, jet washing, fence repairs, painting and more. Free quotes from Dailis Cambridge Garden Services.' : route.path === '/our-work' ? 'Recent gardening and garden maintenance projects in Cambridge from Dailis Cambridge Garden Services. See lawns, hedges, patios and fences we have cared for.' : route.path === '/contact' ? 'Contact Dailis Cambridge Garden Services for a free gardening quote in Cambridge. Call, email, or send a message about your garden maintenance job.' : route.path === '/book' ? 'Request a free quote for gardening services in Cambridge. Lawn mowing, hedge cutting, garden clearance, jet washing and more from Dailis Cambridge Garden Services.' : service?.seo_description ?? 'Professional gardening services and garden maintenance in Cambridge from Dailis Cambridge Garden Services. Free quotes, friendly local service.';
    document.title = title;
    const setMeta = (key: string, attribute: 'name' | 'property', content: string) => {
      const selector = `meta[${attribute}="${key}"]`;
      let meta = document.head.querySelector<HTMLMetaElement>(selector);
      if (!meta) { meta = document.createElement('meta'); meta.setAttribute(attribute, key); document.head.appendChild(meta); }
      meta.content = content;
    };
    setMeta('description', 'name', description);
    setMeta('og:title', 'property', title);
    setMeta('og:description', 'property', description);
    setMeta('robots', 'name', isAdmin ? 'noindex, nofollow' : 'index, follow');
    const canonicalUrl = new URL(route.path, window.location.origin).toString();
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.appendChild(canonical); }
    canonical.href = canonicalUrl;
    document.head.querySelector('#local-business-schema')?.remove();
    document.head.querySelector('#breadcrumb-schema')?.remove();
    if (!isAdmin) {
      const businessName = settings?.business_name ?? 'Dailis Cambridge Garden Services';
      const schema = document.createElement('script');
      schema.id = 'local-business-schema';
      schema.type = 'application/ld+json';
      schema.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'LocalBusiness', name: businessName, description, telephone: settings?.phone ?? PHONE, email: settings?.email ?? EMAIL, address: { '@type': 'PostalAddress', addressLocality: 'Cambridge', addressCountry: 'GB' }, areaServed: (areas.length ? areas.map(area => area.name) : ['Cambridge, United Kingdom']), founder: { '@type': 'Person', name: settings?.owner_name ?? 'Dailis' }, url: window.location.origin });
      document.head.appendChild(schema);
      const trail: { name: string; path: string }[] = service
        ? [{ name: 'Home', path: '/' }, { name: 'Services', path: '/services' }, { name: service.name, path: `/${service.slug}` }]
        : route.path.startsWith('/our-work/') && project
          ? [{ name: 'Home', path: '/' }, { name: 'Our Work', path: '/our-work' }, { name: project.title, path: route.path }]
          : [];
      if (trail.length) {
        const breadcrumb = document.createElement('script');
        breadcrumb.id = 'breadcrumb-schema';
        breadcrumb.type = 'application/ld+json';
        breadcrumb.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: trail.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: new URL(item.path, window.location.origin).toString() })) });
        document.head.appendChild(breadcrumb);
      }
    }
  }, [isAdmin, route.path, service, service?.seo_description, service?.seo_title, settings, areas, project]);
  if (isAdmin) return <AdminApp settings={settings} services={services} />;
  let content: React.ReactNode;
  if (route.path === '/') content = <Home services={services} projects={projects} areas={areas} />;
  else if (route.path === '/about') content = <About />;
  else if (route.path === '/services') content = <Services services={services} />;
  else if (route.path === '/our-work') content = <OurWork projects={projects} />;
  else if (route.path.startsWith('/our-work/')) content = <ProjectDetails project={project} loading={projectLoading} />;
  else if (route.path === '/contact') content = <Contact />;
  else if (route.path === '/book') content = <BookingPage services={services} initialSlug={route.query.get('service') ?? undefined} />;
  else if (service) content = <ServicePage service={service} services={services} projects={projects} />;
  else content = <Home services={services} projects={projects} areas={areas} />;
  return <div className="app-shell"><Header settings={settings} headerServices={services.filter(item => item.show_in_header).sort((a, b) => a.header_order - b.header_order)} />{content}<Footer settings={settings} /><FloatingActions /></div>;
}
