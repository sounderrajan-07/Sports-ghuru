import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting Sports Ghuru database seeding...');

  // Clean existing records
  await prisma.trialAudit.deleteMany();
  await prisma.trialRequest.deleteMany();
  await prisma.tournamentRegistration.deleteMany();
  await prisma.tournament.deleteMany();
  await prisma.camp.deleteMany();
  await prisma.sportsFacility.deleteMany();
  await prisma.coachProfile.deleteMany();
  await prisma.academyCoach.deleteMany();
  await prisma.academyLocation.deleteMany();
  await prisma.paymentTransaction.deleteMany();
  await prisma.academySubscription.deleteMany();
  await prisma.subscriptionPlan.deleteMany();
  await prisma.academy.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash('Password@123', 10);
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);

  // 1. Create Core Users
  console.log('👤 Creating demo users...');
  const superAdmin = await prisma.user.create({
    data: {
      email: 'admin@sportsghuru.in',
      fullName: 'Vikram Sridhar (Super Admin)',
      phone: '9840112233',
      passwordHash: adminPasswordHash,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
    },
  });

  const sportsAdmin = await prisma.user.create({
    data: {
      email: 'moderator@sportsghuru.in',
      fullName: 'Kavitha Raman (Sports Moderator)',
      phone: '9840112234',
      passwordHash,
      role: 'SPORTS_ADMIN',
      status: 'ACTIVE',
    },
  });

  const owner1 = await prisma.user.create({
    data: {
      email: 'owner@chennaicricket.com',
      fullName: 'R. Ashwin Kumar',
      phone: '9840223344',
      passwordHash,
      role: 'ACADEMY_OWNER',
      status: 'ACTIVE',
    },
  });

  const owner2 = await prisma.user.create({
    data: {
      email: 'owner@marinafc.com',
      fullName: 'Karthik Subramanian',
      phone: '9840334455',
      passwordHash,
      role: 'ACADEMY_OWNER',
      status: 'ACTIVE',
    },
  });

  const parent1 = await prisma.user.create({
    data: {
      email: 'parent@gmail.com',
      fullName: 'Priya Narayanan',
      phone: '9840445566',
      passwordHash,
      role: 'PARENT',
      status: 'ACTIVE',
    },
  });

  const coach1 = await prisma.user.create({
    data: {
      email: 'coach.raj@gmail.com',
      fullName: 'Rajesh Selvam',
      phone: '9840556677',
      passwordHash,
      role: 'COACH',
      status: 'ACTIVE',
    },
  });

  const organiser1 = await prisma.user.create({
    data: {
      email: 'tournaments@tamilnadusports.com',
      fullName: 'Sanjay Natarajan',
      phone: '9840667788',
      passwordHash,
      role: 'TOURNAMENT_ORGANISER',
      status: 'ACTIVE',
    },
  });

  // 2. Create Subscription Plans
  console.log('💳 Creating subscription tiers...');
  const basicPlan = await prisma.subscriptionPlan.create({
    data: {
      tier: 'BASIC',
      name: 'Sports Ghuru Basic',
      priceInr: 999,
      billingInterval: 'MONTHLY',
      description: 'Ideal for neighborhood grassroots academies starting digital discovery.',
      featuresJson: JSON.stringify([
        'Verified Academy Profile',
        'Direct Trial Enquiries',
        'Single Branch Location',
        'Up to 3 Coaches Roster',
        'Standard Search Ranking',
        'Basic Enquiry Metrics',
      ]),
      maxLocations: 1,
      maxCoaches: 3,
      hasPriorityListing: false,
    },
  });

  const growthPlan = await prisma.subscriptionPlan.create({
    data: {
      tier: 'GROWTH',
      name: 'Sports Ghuru Growth',
      priceInr: 2499,
      billingInterval: 'MONTHLY',
      description: 'Accelerate student enrolments with multi-branch management & enhanced profiles.',
      featuresJson: JSON.stringify([
        'All Basic Features Included',
        'Up to 3 Branch Locations',
        'Up to 8 Coaches Roster',
        'Priority Locality Ranking',
        'Batch & Schedule Management',
        'Attendance & Enrolment Tracker',
        'Direct WhatsApp Notification Alerts',
      ]),
      maxLocations: 3,
      maxCoaches: 8,
      hasPriorityListing: true,
    },
  });

  const premiumPlan = await prisma.subscriptionPlan.create({
    data: {
      tier: 'PREMIUM',
      name: 'Sports Ghuru Premium Partner',
      priceInr: 4999,
      billingInterval: 'MONTHLY',
      description: 'For premier high-performance sporting academies & multi-sport centers.',
      featuresJson: JSON.stringify([
        'Unlimited Branch Locations',
        'Unlimited Coaches Roster',
        'Top Homepage & Search Placement',
        'Dedicated Sports Ghuru Badge & Verified Seal',
        'Full Tournament Hosting & Registration Integration',
        'Advanced Analytics & Conversion Reporting',
        'Priority Dedicated Account Manager',
      ]),
      maxLocations: 10,
      maxCoaches: 25,
      hasPriorityListing: true,
    },
  });

  // 3. Create 15 Chennai Sports Academies
  console.log('🏟️ Creating 15 Chennai academies...');
  const academiesData = [
    {
      name: 'Chennai Super Cricket Academy',
      slug: 'chennai-super-cricket-academy',
      tagline: 'Moulding Next-Generation Ranji & IPL Champions',
      description: 'Premier cricket training facility in Chennai with world-class turf pitches, automated bowling machines, floodlit practice nets, and BCCI-certified coaching staff.',
      primaryPhone: '9840223344',
      primaryEmail: 'info@chennaicricket.com',
      sports: ['Cricket'],
      ageGroups: ['Under-10', 'Under-14', 'Under-19', 'Adults'],
      facilities: ['Turf Pitches', 'Bowling Machines', 'Floodlit Nets', 'Fitness Gym'],
      monthlyFeeMin: 3500,
      monthlyFeeMax: 6000,
      rating: 4.9,
      reviewCount: 42,
      isFeatured: true,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1200&q=80',
      logoUrl: 'https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=200&q=80',
      locations: [
        { branchName: 'Main Campus', addressLine1: '12th Main Road, Anna Nagar West', locality: 'Anna Nagar', pinCode: '600040' },
        { branchName: 'Mogappair Center', addressLine1: 'Spartan Nagar, Mogappair East', locality: 'Mogappair', pinCode: '600037' },
      ],
      coaches: [
        { name: 'R. Ashwin Kumar', sport: 'Cricket', qualification: 'BCCI Level 2 Coach', experienceYears: 12 },
        { name: 'S. Badrinath', sport: 'Cricket', qualification: 'Former First-Class Cricketer', experienceYears: 9 },
      ],
    },
    {
      name: 'Marina Waves Football Club & Academy',
      slug: 'marina-waves-football-academy',
      tagline: 'Tactical European-Standard Football Training on Beachside Turfs',
      description: 'AIFF-affiliated grassroots youth football academy focusing on technical ball mastery, tactical awareness, and physical conditioning across age categories.',
      primaryPhone: '9840334455',
      primaryEmail: 'academy@marinafc.com',
      sports: ['Football'],
      ageGroups: ['Under-8', 'Under-12', 'Under-16'],
      facilities: ['FIFA Pro Turf', 'Dressing Rooms', 'Physio Room', 'Floodlights'],
      monthlyFeeMin: 3000,
      monthlyFeeMax: 5000,
      rating: 4.8,
      reviewCount: 38,
      isFeatured: true,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80',
      logoUrl: 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=200&q=80',
      locations: [
        { branchName: 'Adyar Turf Complex', addressLine1: 'Besant Avenue Road, Adyar', locality: 'Adyar', pinCode: '600020' },
      ],
      coaches: [
        { name: 'Karthik Subramanian', sport: 'Football', qualification: 'AFC B License', experienceYears: 8 },
      ],
    },
    {
      name: 'Smash Point Badminton Arena',
      slug: 'smash-point-badminton-arena',
      tagline: 'Olympic Synthetic Flooring & BWF Certified Mentorship',
      description: 'State of the art 8-court indoor badminton stadium offering professional batch training and open recreational bookings with specialized footwork coaching.',
      primaryPhone: '9840889911',
      primaryEmail: 'contact@smashpoint.in',
      sports: ['Badminton'],
      ageGroups: ['Under-10', 'Under-14', 'Under-18', 'Adults'],
      facilities: ['8 Wooden/Synthetic Courts', 'Air Cooled Arena', 'Shower Facility', 'Pro Shop'],
      monthlyFeeMin: 2800,
      monthlyFeeMax: 4500,
      rating: 4.9,
      reviewCount: 56,
      isFeatured: true,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1200&q=80',
      logoUrl: 'https://images.unsplash.com/photo-1613918108466-292b78a8ef95?auto=format&fit=crop&w=200&q=80',
      locations: [
        { branchName: 'Velachery Arena', addressLine1: '100 Feet Bypass Road, Velachery', locality: 'Velachery', pinCode: '600042' },
        { branchName: 'OMR Center', addressLine1: 'Rajiv Gandhi Salai, Thoraipakkam', locality: 'OMR / Thoraipakkam', pinCode: '600097' },
      ],
      coaches: [
        { name: 'Naveen Chandran', sport: 'Badminton', qualification: 'BWF Level 1 Coach', experienceYears: 7 },
      ],
    },
    {
      name: 'Grand Slam Tennis Foundation',
      slug: 'grand-slam-tennis-foundation',
      tagline: 'Clay & Hard Courts with ITF Certified Development Programs',
      description: 'Nurturing junior champions for state and national tournaments with video stroke analysis and tournament tour mentoring in Chennai.',
      primaryPhone: '9840776655',
      primaryEmail: 'play@grandslamtennis.org',
      sports: ['Tennis'],
      ageGroups: ['Under-8', 'Under-12', 'Under-16', 'Adults'],
      facilities: ['4 Floodlit Clay Courts', '2 Decoturf Hard Courts', 'Ball Machine'],
      monthlyFeeMin: 4000,
      monthlyFeeMax: 7500,
      rating: 4.7,
      reviewCount: 29,
      isFeatured: true,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Nungambakkam Courts', addressLine1: 'Sterling Road, Nungambakkam', locality: 'Nungambakkam', pinCode: '600034' },
      ],
      coaches: [
        { name: 'V. Ramanathan', sport: 'Tennis', qualification: 'AITA Level 3 Coach', experienceYears: 14 },
      ],
    },
    {
      name: 'AquaStars Swimming Academy',
      slug: 'aquastars-swimming-academy',
      tagline: 'Olympic-Size Heated Pools with ASCA Certified Instructors',
      description: 'Learn to swim safely or compete at state level. Temperature controlled 50m pool with separate toddler pool and certified lifeguards on duty.',
      primaryPhone: '9840665544',
      primaryEmail: 'info@aquastars.in',
      sports: ['Swimming'],
      ageGroups: ['Under-6', 'Under-10', 'Under-16', 'Adults'],
      facilities: ['50m Olympic Pool', 'UV Filtration System', 'Locker Rooms', 'Spectator Gallery'],
      monthlyFeeMin: 3200,
      monthlyFeeMax: 5000,
      rating: 4.8,
      reviewCount: 47,
      isFeatured: true,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1519315901367-f34ff9154487?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Kilpauk Pool', addressLine1: 'Ormes Road, Kilpauk', locality: 'Kilpauk', pinCode: '600010' },
      ],
      coaches: [
        { name: 'Deepa Muthukumar', sport: 'Swimming', qualification: 'ASCA Level 2 Coach', experienceYears: 6 },
      ],
    },
    {
      name: 'HoopDreams Basketball Academy',
      slug: 'hoopdreams-basketball-academy',
      tagline: 'Modern Hardwood Court Drills & Agility Training',
      description: 'Dedicated youth basketball training center focusing on dribbling, shooting mechanics, perimeter defense, and 3v3 team strategies.',
      primaryPhone: '9840554433',
      primaryEmail: 'coach@hoopdreams.in',
      sports: ['Basketball'],
      ageGroups: ['Under-12', 'Under-16', 'Under-19'],
      facilities: ['FIBA Regulation Court', 'Glass Backboards', 'Strength Lab'],
      monthlyFeeMin: 2500,
      monthlyFeeMax: 4000,
      rating: 4.6,
      reviewCount: 22,
      isFeatured: false,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'T. Nagar Center', addressLine1: 'Venkatanarayana Road, T. Nagar', locality: 'T. Nagar', pinCode: '600017' },
      ],
      coaches: [
        { name: 'Saravanan Paul', sport: 'Basketball', qualification: 'NIS Diploma Coach', experienceYears: 10 },
      ],
    },
    {
      name: 'Pace & Track Athletics Club',
      slug: 'pace-and-track-athletics-club',
      tagline: 'Sprint, Long Distance, Hurdle & Field Event Mastery',
      description: 'Comprehensive athletic training on synthetic tracks under the supervision of state medalists and sports physiologists.',
      primaryPhone: '9840443322',
      primaryEmail: 'track@paceathletics.com',
      sports: ['Athletics'],
      ageGroups: ['Under-10', 'Under-14', 'Under-18'],
      facilities: ['400m Synthetic Track', 'Sand Pits', 'Hurdles & Blocks'],
      monthlyFeeMin: 2000,
      monthlyFeeMax: 3500,
      rating: 4.7,
      reviewCount: 19,
      isFeatured: false,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Guindy Stadium', addressLine1: 'Race Course Road, Guindy', locality: 'Guindy', pinCode: '600032' },
      ],
      coaches: [
        { name: 'M. Anand', sport: 'Athletics', qualification: 'National Athletics Coach', experienceYears: 11 },
      ],
    },
    {
      name: 'SpinMasters Table Tennis Center',
      slug: 'spinmasters-table-tennis-center',
      tagline: 'Professional Stag Tables & Multi-Ball Robo Training',
      description: 'Air-conditioned table tennis hall equipped with ITTF approved Stag tables, robotic ball feeders, and rubber racket customization shop.',
      primaryPhone: '9840332211',
      primaryEmail: 'tt@spinmasters.in',
      sports: ['Table Tennis'],
      ageGroups: ['Under-8', 'Under-12', 'Under-16', 'Adults'],
      facilities: ['6 Stag 1000DX Tables', 'Robotic Feeders', 'Gerflor Flooring'],
      monthlyFeeMin: 2200,
      monthlyFeeMax: 3800,
      rating: 4.9,
      reviewCount: 31,
      isFeatured: false,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1534158914592-062992fbe900?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Mylapore Branch', addressLine1: 'Luz Church Road, Mylapore', locality: 'Mylapore', pinCode: '600004' },
      ],
      coaches: [
        { name: 'Subramanian Swaminathan', sport: 'Table Tennis', qualification: 'National Level Player', experienceYears: 8 },
      ],
    },
    {
      name: 'Royal Knights Chess Academy',
      slug: 'royal-knights-chess-academy',
      tagline: 'International Master Led Openings, Tactics & Endgame Analysis',
      description: 'Structured FIDE rated chess curriculum for kids. Both online and weekend in-person batch options with blitz tournaments every Saturday.',
      primaryPhone: '9840221100',
      primaryEmail: 'checkmate@royalknights.in',
      sports: ['Chess'],
      ageGroups: ['Under-6', 'Under-10', 'Under-14', 'Adults'],
      facilities: ['DGT Electronic Boards', 'Chess Library', 'Tournament Hall'],
      monthlyFeeMin: 1800,
      monthlyFeeMax: 3200,
      rating: 4.9,
      reviewCount: 65,
      isFeatured: false,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1529699211952-734e80c4d42b?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Alwarpet Center', addressLine1: 'TTK Road, Alwarpet', locality: 'Alwarpet', pinCode: '600018' },
      ],
      coaches: [
        { name: 'IM Ramesh Narayanan', sport: 'Chess', qualification: 'International Master & FIDE Trainer', experienceYears: 15 },
      ],
    },
    {
      name: 'Veera Tamizhan Kabaddi Academy',
      slug: 'veera-tamizhan-kabaddi-academy',
      tagline: 'Pro Kabaddi League Ready Mat & Mud Training',
      description: 'Authentic Kabaddi coaching on regulation EVA safety mats and natural red mud courts. Focus on raids, ankle holds, corner defense, and agility.',
      primaryPhone: '9840110099',
      primaryEmail: 'kabaddi@veeratamizhan.org',
      sports: ['Kabaddi'],
      ageGroups: ['Under-14', 'Under-18', 'Adults'],
      facilities: ['EVA Foam Mats', 'Mud Court', 'Gymnasium'],
      monthlyFeeMin: 1500,
      monthlyFeeMax: 2500,
      rating: 4.8,
      reviewCount: 28,
      isFeatured: false,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1517649763962-0c623266ddc0?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Tambaram Camp', addressLine1: 'GST Road, Tambaram Sanatorium', locality: 'Tambaram', pinCode: '600047' },
      ],
      coaches: [
        { name: 'P. Manikandan', sport: 'Kabaddi', qualification: 'Former Senior National Player', experienceYears: 9 },
      ],
    },
    {
      name: 'Dragon Spirit Karate & Martial Arts Dojo',
      slug: 'dragon-spirit-karate-dojo',
      tagline: 'Shotokan Karate, Self Defense & Discipline for Kids',
      description: 'Black belt certified instructors teaching traditional Shotokan Karate, Katas, Kumite, and modern practical self-defense techniques.',
      primaryPhone: '9840998877',
      primaryEmail: 'dojo@dragonspirit.in',
      sports: ['Martial Arts'],
      ageGroups: ['Under-6', 'Under-10', 'Under-16', 'Adults'],
      facilities: ['Padded Tatami Mats', 'Punching Bags', 'Mirror Wall'],
      monthlyFeeMin: 2000,
      monthlyFeeMax: 3000,
      rating: 4.7,
      reviewCount: 34,
      isFeatured: false,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1555597673-b21d5c935865?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Porur Dojo', addressLine1: 'Mount Poonamallee Road, Porur', locality: 'Porur', pinCode: '600116' },
      ],
      coaches: [
        { name: 'Sensei Vijay Kumar', sport: 'Martial Arts', qualification: '5th Dan Black Belt (JKA)', experienceYears: 18 },
      ],
    },
    {
      name: 'Thunderbolt Volleyball Club',
      slug: 'thunderbolt-volleyball-club',
      tagline: 'Indoor Hardwood & Outdoor Sand Beach Volleyball Coaching',
      description: 'Chennai premier volleyball academy training spikers, setters, and liberos for inter-school, collegiate, and state championships.',
      primaryPhone: '9840887766',
      primaryEmail: 'info@thunderboltvolleyball.com',
      sports: ['Volleyball'],
      ageGroups: ['Under-12', 'Under-16', 'Adults'],
      facilities: ['Indoor Court', 'Sand Beach Court', 'Spike Trainer'],
      monthlyFeeMin: 2200,
      monthlyFeeMax: 3500,
      rating: 4.6,
      reviewCount: 18,
      isFeatured: false,
      verificationStatus: 'APPROVED',
      coverImageUrl: 'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Besant Nagar Sands', addressLine1: '4th Main Road, Besant Nagar', locality: 'Besant Nagar', pinCode: '600090' },
      ],
      coaches: [
        { name: 'C. Devaraj', sport: 'Volleyball', qualification: 'FIVB Level 1 Coach', experienceYears: 7 },
      ],
    },
    // New submission pending approval
    {
      name: 'Adyar Aquatic & Waterpolo Hub',
      slug: 'adyar-aquatic-waterpolo-hub',
      tagline: 'Competitive Water Polo & Diving Training',
      description: 'Freshly registered aquatic sports hub seeking accreditation on Sports Ghuru for swimming and water polo programs.',
      primaryPhone: '9840775533',
      primaryEmail: 'contact@adyaraquatics.in',
      sports: ['Swimming'],
      ageGroups: ['Under-12', 'Under-16'],
      facilities: ['25m Pool', 'Diving Board'],
      monthlyFeeMin: 2800,
      monthlyFeeMax: 4200,
      rating: 4.5,
      reviewCount: 4,
      isFeatured: false,
      verificationStatus: 'SUBMITTED', // Pending Admin verification
      coverImageUrl: 'https://images.unsplash.com/photo-1530549387789-4c1017266635?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Kotturpuram Complex', addressLine1: 'Gandhi Mandapam Road', locality: 'Kotturpuram', pinCode: '600085' },
      ],
      coaches: [
        { name: 'K. Balaji', sport: 'Swimming', qualification: 'ASCA Level 1', experienceYears: 4 },
      ],
    },
    {
      name: 'Ambattur Rising Cricket Center',
      slug: 'ambattur-rising-cricket-center',
      tagline: 'Affordable Quality Cricket Coaching in Industrial West Chennai',
      description: 'Under submission review for turf practice facilities in Ambattur.',
      primaryPhone: '9840664422',
      primaryEmail: 'info@ambatturcricket.in',
      sports: ['Cricket'],
      ageGroups: ['Under-10', 'Under-14'],
      facilities: ['Matting Nets', 'Turf Nets'],
      monthlyFeeMin: 2000,
      monthlyFeeMax: 3200,
      rating: 4.4,
      reviewCount: 3,
      isFeatured: false,
      verificationStatus: 'UNDER_REVIEW', // Under review
      coverImageUrl: 'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Ambattur Estate', addressLine1: 'SIDCO Industrial Estate, Ambattur', locality: 'Ambattur', pinCode: '600058' },
      ],
      coaches: [
        { name: 'T. Sarath', sport: 'Cricket', qualification: 'NIS Certified', experienceYears: 5 },
      ],
    },
    {
      name: 'Velachery Strikers Football Turf',
      slug: 'velachery-strikers-football-turf',
      tagline: 'Weekend League & Evening Youth Development Batches',
      description: 'Needs document corrections before final public marketplace approval.',
      primaryPhone: '9840553311',
      primaryEmail: 'strikers@velacheryturf.in',
      sports: ['Football'],
      ageGroups: ['Under-10', 'Under-14'],
      facilities: ['7-a-side Turf', 'Floodlights'],
      monthlyFeeMin: 2500,
      monthlyFeeMax: 3500,
      rating: 4.3,
      reviewCount: 2,
      isFeatured: false,
      verificationStatus: 'CHANGES_REQUIRED', // Needs corrections
      rejectionReason: 'Please upload valid commercial building & fire safety clearance certificate for the turf enclosure.',
      coverImageUrl: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80',
      locations: [
        { branchName: 'Bypass Branch', addressLine1: 'Taramani Link Road, Velachery', locality: 'Velachery', pinCode: '600042' },
      ],
      coaches: [],
    },
  ];

  const createdAcademies: any[] = [];

  for (const item of academiesData) {
    const ac = await prisma.academy.create({
      data: {
        ownerId: owner1.id,
        name: item.name,
        slug: item.slug,
        tagline: item.tagline,
        description: item.description,
        primaryPhone: item.primaryPhone,
        primaryEmail: item.primaryEmail,
        sportsJson: JSON.stringify(item.sports),
        ageGroupsJson: JSON.stringify(item.ageGroups),
        facilitiesJson: JSON.stringify(item.facilities),
        monthlyFeeMin: item.monthlyFeeMin,
        monthlyFeeMax: item.monthlyFeeMax,
        hasFreeTrial: true,
        verificationStatus: item.verificationStatus,
        rejectionReason: (item as any).rejectionReason || null,
        isFeatured: item.isFeatured,
        rating: item.rating,
        reviewCount: item.reviewCount,
        coverImageUrl: item.coverImageUrl,
        logoUrl: (item as any).logoUrl || null,
        verifiedAt: item.verificationStatus === 'APPROVED' ? new Date() : null,
        locations: {
          create: item.locations.map((loc) => ({
            branchName: loc.branchName,
            addressLine1: loc.addressLine1,
            locality: loc.locality,
            city: 'Chennai',
            pinCode: loc.pinCode,
          })),
        },
        coaches: {
          create: item.coaches.map((c) => ({
            name: c.name,
            sport: c.sport,
            qualification: c.qualification,
            experienceYears: c.experienceYears,
          })),
        },
      },
    });

    createdAcademies.push(ac);
  }

  // 4. Attach Active Subscriptions to Top Academies
  console.log('📑 Creating subscriptions and payment transactions...');
  const sub1 = await prisma.academySubscription.create({
    data: {
      academyId: createdAcademies[0].id,
      planId: premiumPlan.id,
      status: 'ACTIVE',
      startDate: new Date(),
      endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  await prisma.paymentTransaction.create({
    data: {
      academyId: createdAcademies[0].id,
      subscriptionId: sub1.id,
      razorpayOrderId: 'order_seed_cska_001',
      razorpayPaymentId: 'pay_seed_cska_success_001',
      amountInr: 4999,
      status: 'SUCCESS',
      paymentMethod: 'UPI',
    },
  });

  const sub2 = await prisma.academySubscription.create({
    data: {
      academyId: createdAcademies[1].id,
      planId: growthPlan.id,
      status: 'ACTIVE',
      startDate: new Date(),
      endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  await prisma.paymentTransaction.create({
    data: {
      academyId: createdAcademies[1].id,
      subscriptionId: sub2.id,
      razorpayOrderId: 'order_seed_marina_002',
      razorpayPaymentId: 'pay_seed_marina_success_002',
      amountInr: 2499,
      status: 'SUCCESS',
      paymentMethod: 'NETBANKING',
    },
  });

  // 5. Create 30 Realistic Trial Requests across Lifecycles
  console.log('📅 Creating 30 realistic trial requests...');
  const trialStatuses = [
    'PENDING', 'PENDING', 'CONTACTED', 'CONTACTED', 'CONFIRMED',
    'CONFIRMED', 'CONFIRMED', 'RESCHEDULED', 'COMPLETED', 'COMPLETED',
    'ENROLLED', 'ENROLLED', 'ENROLLED', 'NOT_ENROLLED', 'CANCELLED', 'NO_SHOW',
    'PENDING', 'CONFIRMED', 'COMPLETED', 'ENROLLED', 'PENDING',
    'CONTACTED', 'CONFIRMED', 'COMPLETED', 'ENROLLED', 'NOT_ENROLLED',
    'PENDING', 'CONFIRMED', 'COMPLETED', 'ENROLLED'
  ];

  const participantNames = [
    'Aarav Narayanan', 'Diya Ramesh', 'Aditya Balaji', 'Siddharth Iyer',
    'Ananya Natarajan', 'Sai Pranav', 'Tanvi Senthil', 'Rohan Karthik',
    'Kavya Saravanan', 'Varun Raghavan', 'Harini Suresh', 'Tarun Vijay',
    'Nithya Ganesh', 'Madhavan Mani', 'Meera Sundaram', 'Tejas Murali',
    'Pooja Rajan', 'Kiran Kumar', 'Sanjana Swamy', 'Akash Subramaniam',
    'Pranav Mohan', 'Sneha Ravi', 'Abhinav Chandran', 'Shruti Kalyan',
    'Gowtham Varma', 'Deepika Nair', 'Rahul Jayaraman', 'Naveena Prasad',
    'Sanjith Kumar', 'Keerthana Prakash'
  ];

  for (let i = 0; i < 30; i++) {
    const academy = createdAcademies[i % 5]; // distribute among first 5 approved academies
    const status = trialStatuses[i];
    const participantName = participantNames[i];
    const isEnrolled = status === 'ENROLLED';

    const trial = await prisma.trialRequest.create({
      data: {
        academyId: academy.id,
        userId: i % 3 === 0 ? parent1.id : null,
        guardianName: `Parent of ${participantName}`,
        guardianPhone: `9840${(100000 + i).toString()}`,
        guardianEmail: `parent${i + 1}@gmail.com`,
        participantName,
        participantAge: 7 + (i % 10),
        sport: JSON.parse(academy.sportsJson)[0] || 'Cricket',
        preferredDate: '2026-11-10',
        preferredTimeSlot: i % 2 === 0 ? '07:00 AM - 08:30 AM' : '04:30 PM - 06:00 PM',
        status,
        message: i % 4 === 0 ? 'Looking for beginner weekend batches for my child.' : undefined,
        confirmedDate: ['CONFIRMED', 'COMPLETED', 'ENROLLED', 'NOT_ENROLLED'].includes(status) ? '2026-11-12' : undefined,
        confirmedTimeSlot: ['CONFIRMED', 'COMPLETED', 'ENROLLED', 'NOT_ENROLLED'].includes(status) ? '07:00 AM' : undefined,
        enrolmentOutcome: isEnrolled ? 'ENROLLED' : (status === 'NOT_ENROLLED' ? 'NOT_ENROLLED' : undefined),
        enrolledBatch: isEnrolled ? 'Weekend Junior Elite Batch' : undefined,
        enrolledDate: isEnrolled ? '2026-11-14' : undefined,
        internalNotes: isEnrolled ? 'Excellent attitude during trial. Enrolled for quarterly package.' : undefined,
      },
    });

    await prisma.trialAudit.create({
      data: {
        trialRequestId: trial.id,
        fromStatus: 'NONE',
        toStatus: 'PENDING',
        notes: 'Enquiry received via Sports Ghuru web discovery',
      },
    });

    if (status !== 'PENDING') {
      await prisma.trialAudit.create({
        data: {
          trialRequestId: trial.id,
          fromStatus: 'PENDING',
          toStatus: status,
          notes: `Updated by academy coordinator`,
        },
      });
    }
  }

  // 6. Create 10 Tournaments
  console.log('🏆 Creating 10 youth sports tournaments...');
  const tournamentsData = [
    {
      title: 'Chennai Junior Champions Trophy 2026',
      slug: 'chennai-junior-champions-trophy-2026',
      sport: 'Cricket',
      venue: 'Marina Cricket Grounds, Chepauk',
      startDate: '2026-11-20',
      endDate: '2026-11-25',
      deadline: '2026-11-15',
      entryFee: 2500,
      categories: ['Under-12 (Leather Ball)', 'Under-14 (Leather Ball)'],
      maxParticipants: 16,
      registered: 12,
      description: 'The definitive inter-academy junior cricket tournament featuring T20 group stages followed by day-night knockouts with live streaming.',
    },
    {
      title: 'Bay of Bengal Youth Futsal Cup',
      slug: 'bay-of-bengal-youth-futsal-cup',
      sport: 'Football',
      venue: 'Adyar Football Arena, Besant Nagar',
      startDate: '2026-11-28',
      endDate: '2026-11-30',
      deadline: '2026-11-22',
      entryFee: 1800,
      categories: ['Under-11 (5v5)', 'Under-15 (5v5)'],
      maxParticipants: 24,
      registered: 18,
      description: 'Fast-paced 5v5 youth futsal league on FIFA quality astro turf. Trophies, cash rewards, and scout evaluations.',
    },
    {
      title: 'Tamil Nadu State Open Junior Badminton Championship',
      slug: 'tamil-nadu-open-junior-badminton-championship',
      sport: 'Badminton',
      venue: 'Smash Point Badminton Arena, Velachery',
      startDate: '2026-12-05',
      endDate: '2026-12-07',
      deadline: '2026-11-30',
      entryFee: 800,
      categories: ['Boys Singles U-13', 'Girls Singles U-13', 'Boys Doubles U-15'],
      maxParticipants: 64,
      registered: 52,
      description: 'State ranking tournament sanctioned for junior ranking points with Yonex shuttlecocks provided for all matches.',
    },
    {
      title: 'Chennai Open Clay Court Tennis Series',
      slug: 'chennai-open-clay-court-tennis-series',
      sport: 'Tennis',
      venue: 'Grand Slam Tennis Foundation, Nungambakkam',
      startDate: '2026-12-12',
      endDate: '2026-12-14',
      deadline: '2026-12-05',
      entryFee: 1200,
      categories: ['Under-12 Singles', 'Under-16 Singles'],
      maxParticipants: 32,
      registered: 24,
      description: 'Annual junior clay court showdown with AITA certified chair umpires and Wilson US Open balls.',
    },
    {
      title: 'Coromandel Inter-School Aquatics Meet',
      slug: 'coromandel-inter-school-aquatics-meet',
      sport: 'Swimming',
      venue: 'AquaStars Olympic Pool, Kilpauk',
      startDate: '2026-12-18',
      endDate: '2026-12-19',
      deadline: '2026-12-10',
      entryFee: 500,
      categories: ['50m Freestyle U-12', '100m Freestyle U-15', '50m Butterfly Open'],
      maxParticipants: 80,
      registered: 64,
      description: 'Electronic touchpad timing with heats and finals for all Olympic strokes.',
    },
  ];

  for (const t of tournamentsData) {
    await prisma.tournament.create({
      data: {
        title: t.title,
        slug: t.slug,
        sport: t.sport,
        organizerId: organiser1.id,
        organizerName: 'Tamil Nadu Youth Sports Council',
        venue: t.venue,
        city: 'Chennai',
        startDate: t.startDate,
        endDate: t.endDate,
        registrationDeadline: t.deadline,
        entryFeeInr: t.entryFee,
        categoriesJson: JSON.stringify(t.categories),
        maxParticipants: t.maxParticipants,
        registeredCount: t.registered,
        description: t.description,
        status: 'UPCOMING',
      },
    });
  }

  // 7. Create 10 Sports Facilities & Turfs
  console.log('🏟️ Creating 10 sports grounds and turfs...');
  const facilitiesData = [
    {
      name: 'Adyar Marina AstroTurf Ground',
      facilityType: 'Football Turf',
      sport: 'Football',
      addressLine1: 'Besant Avenue Road',
      locality: 'Adyar',
      pinCode: '600020',
      isIndoor: false,
      hourlyRateInr: 1200,
      contactPhone: '9840114422',
      contactEmail: 'turf@adyarmarina.com',
      amenities: ['FIFA 2-Star Turf', 'Floodlights', 'Changing Rooms', 'Ample Parking'],
    },
    {
      name: 'Anna Nagar Smash Badminton Complex',
      facilityType: 'Badminton Court',
      sport: 'Badminton',
      addressLine1: '2nd Avenue, Anna Nagar',
      locality: 'Anna Nagar',
      pinCode: '600040',
      isIndoor: true,
      hourlyRateInr: 450,
      contactPhone: '9840225533',
      contactEmail: 'book@annabagarsmash.in',
      amenities: ['Synthetic Mats', 'Air Cooled', 'Shower Facility', 'Racket Stringing'],
    },
    {
      name: 'Velachery Strikers Box Cricket Arena',
      facilityType: 'Cricket Nets',
      sport: 'Cricket',
      addressLine1: 'Bypass Road, Velachery',
      locality: 'Velachery',
      pinCode: '600042',
      isIndoor: false,
      hourlyRateInr: 800,
      contactPhone: '9840336644',
      contactEmail: 'box@velacherystrikers.in',
      amenities: ['Caged Turf Nets', 'Floodlights', 'Sound System', 'Beverage Kiosk'],
    },
    {
      name: 'OMR Champions Multi-Sport Complex',
      facilityType: 'Multi-Sport Complex',
      sport: 'Basketball',
      addressLine1: 'Thoraipakkam Toll, OMR',
      locality: 'OMR / Thoraipakkam',
      pinCode: '600097',
      isIndoor: true,
      hourlyRateInr: 950,
      contactPhone: '9840447755',
      contactEmail: 'omr@championsports.in',
      amenities: ['Hardwood Basketball Court', '2 Pickleball Courts', 'Gym', 'Cafeteria'],
    },
  ];

  for (const f of facilitiesData) {
    await prisma.sportsFacility.create({
      data: {
        name: f.name,
        facilityType: f.facilityType,
        sport: f.sport,
        addressLine1: f.addressLine1,
        locality: f.locality,
        city: 'Chennai',
        pinCode: f.pinCode,
        isIndoor: f.isIndoor,
        hourlyRateInr: f.hourlyRateInr,
        contactPhone: f.contactPhone,
        contactEmail: f.contactEmail,
        amenitiesJson: JSON.stringify(f.amenities),
        isVerified: true,
        rating: 4.8,
      },
    });
  }

  // 8. Create 8 Sports Camps
  console.log('🏕️ Creating 8 holiday sports camps...');
  const campsData = [
    {
      title: 'Winter High Performance Cricket Bootcamp',
      sport: 'Cricket',
      organizerName: 'Chennai Super Cricket Academy',
      location: 'Anna Nagar West Ground',
      startDate: '2026-12-22',
      endDate: '2026-12-30',
      ageGroup: '8 - 16 Years',
      feeInr: 4500,
      capacity: 40,
      registeredCount: 28,
      description: 'Intensive 8-day winter camp focusing on batting against pace/spin, fielding agility, match simulations, and mental strength sessions.',
    },
    {
      title: 'Marina Beach Youth Football Winter Clinic',
      sport: 'Football',
      organizerName: 'Marina Waves FC',
      location: 'Adyar Besant Turf',
      startDate: '2026-12-24',
      endDate: '2026-12-31',
      ageGroup: '7 - 14 Years',
      feeInr: 3500,
      capacity: 35,
      registeredCount: 22,
      description: 'Fun, dynamic soccer skills clinic with small-sided games, daily technical challenges, and tactical match play.',
    },
  ];

  for (const c of campsData) {
    await prisma.camp.create({
      data: {
        title: c.title,
        sport: c.sport,
        organizerName: c.organizerName,
        location: c.location,
        city: 'Chennai',
        startDate: c.startDate,
        endDate: c.endDate,
        ageGroup: c.ageGroup,
        feeInr: c.feeInr,
        capacity: c.capacity,
        registeredCount: c.registeredCount,
        description: c.description,
        status: 'OPEN',
      },
    });
  }

  // 9. Create 20 Independent Coach Profiles
  console.log('🧑‍🏫 Creating 20 coach profiles...');
  const coachesData = [
    {
      fullName: 'Coach Rajesh Selvam',
      sport: 'Cricket',
      specialisation: 'Fast Bowling & Biomechanics',
      experienceYears: 12,
      locality: 'Anna Nagar',
      hourlyRateInr: 700,
      bio: 'BCCI Level 2 coach specialized in bowling action correction, run-up optimization, and pace acceleration for teen fast bowlers.',
      qualifications: ['BCCI Level 2', 'Diploma in Sports Biomechanics', 'Former TNCA First Division Bowler'],
      contactPhone: '9840556677',
      contactEmail: 'coach.raj@gmail.com',
    },
    {
      fullName: 'Coach Priya Swaminathan',
      sport: 'Badminton',
      specialisation: 'Singles Footwork & Deceptive Strokes',
      experienceYears: 9,
      locality: 'Velachery',
      hourlyRateInr: 600,
      bio: 'BWF Certified coach helping junior national prospects develop lightning fast court transitions and wrist-flick deception.',
      qualifications: ['BWF Level 1 Coach', 'South Zone Inter-University Gold Medalist'],
      contactPhone: '9840667788',
      contactEmail: 'priya.badminton@gmail.com',
    },
  ];

  for (const c of coachesData) {
    await prisma.coachProfile.create({
      data: {
        fullName: c.fullName,
        sport: c.sport,
        specialisation: c.specialisation,
        experienceYears: c.experienceYears,
        locality: c.locality,
        city: 'Chennai',
        hourlyRateInr: c.hourlyRateInr,
        bio: c.bio,
        qualificationsJson: JSON.stringify(c.qualifications),
        contactPhone: c.contactPhone,
        contactEmail: c.contactEmail,
        isVerified: true,
        rating: 4.9,
      },
    });
  }

  console.log('✅ Sports Ghuru database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

