import type { SiteSettingsMap } from '../../shared/types/site'

export const DEFAULT_SITE_SETTINGS: SiteSettingsMap = {
  churchName: 'New Light City Church',
  announcementText: 'Sunday Worship — 8:00 AM & 2:00 PM',
  phoneDisplay: '0945 815 9546',
  phoneHref: 'tel:+639458159546',
  email: 'media@newlightcity.org',
  addressLine1: '15 General Alejo G. Santos Highway',
  addressLine2: 'Bustos, 3007 Bulacan, Philippines',
  facebookUrl: 'https://www.facebook.com/NewLightCityChurch/',
  googleMapsShareUrl: 'https://share.google/crl3fO5NjgQyPVLyK',
  googleMapsEmbedUrl:
    'https://www.google.com/maps?q=15%20General%20Alejo%20G.%20Santos%20Highway%2C%20Bustos%2C%20Bulacan&output=embed',
  heroEyebrow: 'New Light City Church · Bustos, Bulacan',
  heroTitlePrefix: 'Welcome',
  heroTitleAccent: 'home.',
  heroCopy:
    'A church where people encounter Jesus, find family, discover purpose, and become disciple-makers who bring light wherever they go.',
  heroImageUrl: '/images/hero-bg.jpg',
  firstVisitEyebrow: 'New here?',
  firstVisitHeadline: 'Your first visit should feel easy.',
  firstVisitLead:
    'Come as you are. Our team is ready to welcome you, guide your family, and help you feel at home from the moment you arrive.',
  missionEyebrow: 'Our mission',
  missionHeadlinePrefix: 'We are building a Bible-centered family that',
  missionHeadlineAccent: 'wins souls',
  missionHeadlineSuffix: 'and makes disciples.',
  missionLead1:
    'New Light City Church sincerely pursues the extension of God’s Kingdom through a personal relationship with Jesus Christ as King, Savior, and Lord.',
  missionLead2:
    'Our heart is to help every person take a clear next step in faith.',
  ministriesEyebrow: 'Find your people',
  ministriesHeadline: 'There is a place for every generation.',
  messagesEyebrow: 'Messages & worship',
  messagesHeadline: 'Faith for real life.',
  eventsEyebrow: 'Church life',
  eventsHeadline: 'There is always a next step.',
  galleryEyebrow: 'This is family',
  galleryHeadline: 'Church is more than a service.',
  pastorsEyebrow: 'Meet our pastors',
  pastorsHeadline: 'Leading people into God’s purpose.',
  pastorsQuote:
    '“You are not just a visitor—you are family. We believe God has a purpose for your life, and we want to help you walk in it.”',
  scheduleEyebrow: 'Gather with us',
  scheduleHeadline: 'A seat is waiting for you.',
  scheduleLead:
    'Come as you are for worship, a practical message, and a warm community ready to welcome you.',
  visitEyebrow: 'Plan your visit',
  visitHeadline: 'We can’t wait to meet you.',
  visitCopy:
    'Whether you are new to faith, returning to church, or looking for a church home, you are welcome here.',
  connectEyebrow: 'Take your next step',
  connectHeadline: 'Don’t just attend. Belong.',
  footerTagline: 'A place of light, love, and transformation in Bustos, Bulacan.',
  footerMotto: 'Jesus is Lord.',
}

export const DEFAULT_SERVICE_SCHEDULES = [
  {
    title: 'Sunday Worship',
    dayLabel: 'Every Sunday',
    dayOfWeek: 0,
    startTimes24h: '08:00,14:00',
    eventPillText: '8 AM & 2 PM',
    scheduleRightLine1: '8:00 AM',
    scheduleRightLine2: '2:00 PM',
    eventDescription:
      'Powerful worship, biblical preaching, and community for the whole family.',
    scheduleDescription: 'Spirit-filled worship and Bible-centered preaching',
    showInEvents: true,
    showInSchedule: true,
    isCountdownTarget: true,
    sortOrder: 1,
  },
  {
    title: 'All Leaders Training',
    dayLabel: 'Every Wednesday',
    dayOfWeek: 3,
    startTimes24h: '19:00',
    eventPillText: '7:00 PM',
    scheduleRightLine1: 'Wednesday',
    scheduleRightLine2: '7:00 PM',
    eventDescription:
      'Leadership development, discipleship, and equipping for every leader.',
    scheduleDescription: 'Leadership development, discipleship, and equipping',
    showInEvents: true,
    showInSchedule: true,
    isCountdownTarget: false,
    sortOrder: 2,
  },
  {
    title: 'School of Leaders',
    dayLabel: 'Every Friday',
    dayOfWeek: 5,
    startTimes24h: '19:00',
    eventPillText: '7:00 PM',
    scheduleRightLine1: 'Friday',
    scheduleRightLine2: '7:00 PM',
    eventDescription:
      'Focused training to develop disciples, mentors, and future ministry leaders.',
    scheduleDescription: 'Focused training for disciples and future leaders',
    showInEvents: true,
    showInSchedule: true,
    isCountdownTarget: false,
    sortOrder: 3,
  },
]

export const DEFAULT_VISIT_FAQS = [
  {
    slug: 'wear',
    stepNumber: '01',
    question: 'What should I wear?',
    summary: 'No dress code. Wear whatever makes you comfortable.',
    modalEyebrow: 'Your first visit',
    modalTitle: 'Come as you are.',
    modalBody:
      'There is no formal dress code at New Light City Church. Some people dress casually, while others prefer something more formal. What matters most is that you feel comfortable and ready to worship.',
    sortOrder: 1,
  },
  {
    slug: 'arrival',
    stepNumber: '02',
    question: 'What happens when I arrive?',
    summary:
      'Our welcome team will help you find the worship area and answer questions.',
    modalEyebrow: 'Your first visit',
    modalTitle: 'You will be welcomed.',
    modalBody:
      'Arrive a little early so you can find a comfortable seat and meet our welcome team. They can help with directions, answer questions, and make your first visit easier.',
    sortOrder: 2,
  },
  {
    slug: 'kids',
    stepNumber: '03',
    question: 'What about my kids?',
    summary:
      'Children are welcomed into a safe, joyful environment where they can learn about Jesus.',
    modalEyebrow: 'Your first visit',
    modalTitle: 'Your children are welcome.',
    modalBody:
      'Kids can enjoy a joyful, age-appropriate environment designed to help them learn about Jesus. Ask a volunteer when you arrive and they will guide your family.',
    sortOrder: 3,
  },
]

export const DEFAULT_PATHWAY_STEPS = [
  {
    stepNumber: '01',
    title: 'Discover',
    description: 'Encounter Jesus and experience His grace.',
    sortOrder: 1,
  },
  {
    stepNumber: '02',
    title: 'Belong',
    description: 'Find spiritual family and genuine community.',
    sortOrder: 2,
  },
  {
    stepNumber: '03',
    title: 'Grow',
    description: 'Build strong foundations through Scripture.',
    sortOrder: 3,
  },
  {
    stepNumber: '04',
    title: 'Serve',
    description: 'Use your gifts to make a meaningful difference.',
    sortOrder: 4,
  },
  {
    stepNumber: '05',
    title: 'Lead',
    description: 'Become a disciple-maker who raises others.',
    sortOrder: 5,
  },
]

export const DEFAULT_MINISTRIES = [
  {
    slug: 'worship-creative',
    title: 'Worship & Creative',
    description: 'Music, media, production, and creative storytelling.',
    imageUrl: '/images/worship-pastor-gideon.avif',
    imageAlt: 'Worship ministry',
    isFeatured: true,
    sortOrder: 1,
  },
  {
    slug: 'school-of-leaders',
    title: 'School of Leaders',
    description: 'Equipping disciples and developing future ministry leaders.',
    imageUrl: '/images/school-of-leaders.jpeg',
    imageAlt: 'School of Leaders',
    isFeatured: false,
    sortOrder: 2,
  },
  {
    slug: 'cell-groups',
    title: 'Cell Groups',
    description: 'Grow through relationships and mentorship.',
    imageUrl: '/images/cell-groups.jpg',
    imageAlt: 'Life Groups',
    isFeatured: false,
    sortOrder: 3,
  },
  {
    slug: 'kids',
    title: 'Kids',
    description: 'A joyful environment where children learn about Jesus.',
    imageUrl: '/images/kids-ministry.jpg',
    imageAlt: 'Children at church',
    isFeatured: false,
    sortOrder: 4,
  },
  {
    slug: 'outreach',
    title: 'Outreach',
    description: 'Serving communities with compassion and hope.',
    imageUrl: '/images/outreach.jpg',
    imageAlt: 'Outreach gathering',
    isFeatured: false,
    sortOrder: 5,
  },
]

export const DEFAULT_MESSAGES = [
  {
    category: 'Sunday Worship',
    title: 'Watch our latest Sunday message',
    description: 'Practical, Bible-centered preaching for everyday faith.',
    thumbnailUrl: '/images/sermon-sunday.avif',
    thumbnailAlt: 'Sunday preaching',
    externalUrl: 'https://www.facebook.com/NewLightCityChurch/',
    videoEmbedUrl: null,
    speaker: 'New Light City Church',
    preachedAt: null,
    sortOrder: 1,
  },
  {
    category: 'School of Leaders',
    title: 'Leadership and discipleship training',
    description:
      'Biblical leadership, character, mentoring, and ministry preparation.',
    thumbnailUrl: '/images/school-of-leaders.jpeg',
    thumbnailAlt: 'School of Leaders gathering',
    externalUrl: 'https://www.facebook.com/NewLightCityChurch/',
    videoEmbedUrl: null,
    speaker: 'New Light City Church',
    preachedAt: null,
    sortOrder: 2,
  },
  {
    category: 'All Leaders Training',
    title: 'Leadership development and discipleship',
    description: 'Recharge your faith in the middle of the week.',
    thumbnailUrl: '/images/community-leaders.avif',
    thumbnailAlt: 'Church community',
    externalUrl: 'https://www.facebook.com/NewLightCityChurch/',
    videoEmbedUrl: null,
    speaker: 'New Light City Church',
    preachedAt: null,
    sortOrder: 3,
  },
]

export const DEFAULT_GALLERY_PHOTOS = [
  {
    caption: 'Next Generation',
    imageUrl: '/images/kids-ministry.jpg',
    imageAlt: 'Children enjoying church activities',
    isFeatured: true,
    sortOrder: 1,
  },
  {
    caption: 'Community',
    imageUrl: '/images/community-leaders.avif',
    imageAlt: 'Young people gathered together',
    isFeatured: false,
    sortOrder: 2,
  },
  {
    caption: 'Worship',
    imageUrl: '/images/worship-pastor-gideon.avif',
    imageAlt: 'Worship leader',
    isFeatured: false,
    sortOrder: 3,
  },
  {
    caption: 'Cell Groups',
    imageUrl: '/images/cell-groups.jpg',
    imageAlt: 'Life Groups gathering',
    isFeatured: false,
    sortOrder: 4,
  },
  {
    caption: 'Outreach',
    imageUrl: '/images/outreach.jpg',
    imageAlt: 'Community outreach',
    isFeatured: false,
    sortOrder: 5,
  },
]

export const DEFAULT_PASTORS = [
  {
    name: 'Pastor Gideon Lopez',
    role: 'Lead Pastor',
    photoUrl: '/images/worship-pastor-gideon.avif',
    bio: null,
    sortOrder: 1,
  },
  {
    name: 'Pastor Charmaine Lopez',
    role: 'Lead Pastor',
    photoUrl: '/images/pastor-charmaine.avif',
    bio: null,
    sortOrder: 2,
  },
]
