export const EVENT_CATEGORIES = [
  'Technical',
  'Hackathon',
  'Workshop',
  'Symposium',
  'Paper Presentation',
  'Cultural',
  'Sports',
  'Seminar',
  'Other',
];

export const EVENT_SCOPES = ['Intra-department', 'Inter-department', 'Sports', 'External'];

export const REGISTRATION_TYPES = [
  { value: 'individual', label: 'Individual Only' },
  { value: 'team', label: 'Team Only' },
  { value: 'both', label: 'Individual or Team' },
  { value: 'external', label: 'External Portal' },
];

export const YEARS = [1, 2, 3, 4, 5];

export const formatDate = (dateValue) => {
  if (!dateValue) return '—';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const formatDateInput = (dateValue) => {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
};

export const formatFee = (fee) => {
  if (!fee || Number(fee) === 0) return 'Free';
  return `₹${Number(fee).toLocaleString('en-IN')}`;
};

export const FALLBACK_POSTERS = {
  Technical: 'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=900&q=80',
  Hackathon: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=900&q=80',
  Workshop: 'https://images.unsplash.com/photo-1555949963-aa79dcee981c?auto=format&fit=crop&w=900&q=80',
  Symposium: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80',
  'Paper Presentation': 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=900&q=80',
  Cultural: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=80',
  Sports: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=900&q=80',
  Seminar: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=900&q=80',
  Other: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=900&q=80',
};
