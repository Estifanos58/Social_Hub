import {
  ChatroomRole,
  Comment,
  FollowRequestStatus,
  NotificationType,
  Post,
  Prisma,
  PrismaClient,
  Reaction,
  ReactionType,
  User,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const hoursAgo = (h: number) => new Date(Date.now() - h * 60 * 60 * 1000);
const daysAgo = (d: number) => new Date(Date.now() - d * 24 * 60 * 60 * 1000);

const SEED_USERS = [
  {
    firstname: 'Alex',
    lastname: 'Rivera',
    email: 'alex.rivera@socialhub.dev',
    bio: 'Full-stack engineer, coffee enthusiast, and weekend trail runner.',
    avatarUrl: 'https://randomuser.me/api/portraits/men/11.jpg',
    verified: true,
    isPrivate: false,
    lastSeenAt: hoursAgo(0.1),
  },
  {
    firstname: 'Maya',
    lastname: 'Lin',
    email: 'maya.lin@socialhub.dev',
    bio: 'Product designer crafting clean interfaces. San Francisco.',
    avatarUrl: 'https://randomuser.me/api/portraits/women/12.jpg',
    verified: true,
    isPrivate: false,
    lastSeenAt: hoursAgo(0.5),
  },
  {
    firstname: 'Liam',
    lastname: 'OConnor',
    email: 'liam.oconnor@socialhub.dev',
    bio: 'Street & landscape photographer. Chasing golden hour.',
    avatarUrl: 'https://randomuser.me/api/portraits/men/22.jpg',
    verified: true,
    isPrivate: false,
    lastSeenAt: hoursAgo(1),
  },
  {
    firstname: 'Sofia',
    lastname: 'Martinez',
    email: 'sofia.martinez@socialhub.dev',
    bio: 'Home chef & sourdough baker. Sharing recipes and kitchen experiments.',
    avatarUrl: 'https://randomuser.me/api/portraits/women/24.jpg',
    verified: true,
    isPrivate: false,
    lastSeenAt: hoursAgo(2),
  },
  {
    firstname: 'Noah',
    lastname: 'Kim',
    email: 'noah.kim@socialhub.dev',
    bio: 'Distributed systems, Rust, and mechanical keyboards.',
    avatarUrl: 'https://randomuser.me/api/portraits/men/32.jpg',
    verified: true,
    isPrivate: true,
    lastSeenAt: hoursAgo(3),
  },
  {
    firstname: 'Zara',
    lastname: 'Ahmed',
    email: 'zara.ahmed@socialhub.dev',
    bio: 'Architect & urban sketching lover. London / Cairo.',
    avatarUrl: 'https://randomuser.me/api/portraits/women/33.jpg',
    verified: true,
    isPrivate: false,
    lastSeenAt: hoursAgo(4),
  },
  {
    firstname: 'Ethan',
    lastname: 'Brooks',
    email: 'ethan.brooks@socialhub.dev',
    bio: 'Indie game dev & pixel artist. Building worlds one tile at a time.',
    avatarUrl: 'https://randomuser.me/api/portraits/men/41.jpg',
    verified: true,
    isPrivate: false,
    lastSeenAt: hoursAgo(5),
  },
  {
    firstname: 'Chloe',
    lastname: 'Dubois',
    email: 'chloe.dubois@socialhub.dev',
    bio: 'Bookworm, vinyl collector, and vintage film camera nerd.',
    avatarUrl: 'https://randomuser.me/api/portraits/women/44.jpg',
    verified: true,
    isPrivate: true,
    lastSeenAt: hoursAgo(8),
  },
  {
    firstname: 'Mateo',
    lastname: 'Silva',
    email: 'mateo.silva@socialhub.dev',
    bio: 'Data scientist & football analytics. Always curious.',
    avatarUrl: 'https://randomuser.me/api/portraits/men/52.jpg',
    verified: true,
    isPrivate: false,
    lastSeenAt: hoursAgo(10),
  },
  {
    firstname: 'Aria',
    lastname: 'Patel',
    email: 'aria.patel@socialhub.dev',
    bio: 'Biotech researcher & amateur botanist. Plant mom of 27.',
    avatarUrl: 'https://randomuser.me/api/portraits/women/55.jpg',
    verified: true,
    isPrivate: false,
    lastSeenAt: hoursAgo(12),
  },
  {
    firstname: 'Lucas',
    lastname: 'Weber',
    email: 'lucas.weber@socialhub.dev',
    bio: 'Cyclist, espresso snob, and open-source contributor.',
    avatarUrl: 'https://randomuser.me/api/portraits/men/61.jpg',
    verified: true,
    isPrivate: false,
    lastSeenAt: daysAgo(1),
  },
  {
    firstname: 'Elena',
    lastname: 'Rossi',
    email: 'elena.rossi@socialhub.dev',
    bio: 'Travel writer & ceramicist. Currently exploring northern Italy.',
    avatarUrl: 'https://randomuser.me/api/portraits/women/63.jpg',
    verified: true,
    isPrivate: false,
    lastSeenAt: daysAgo(1),
  },
  {
    firstname: 'Marcus',
    lastname: 'Johnson',
    email: 'marcus.johnson@socialhub.dev',
    bio: 'Music producer & synth tinkerer. Late night studio sessions.',
    avatarUrl: 'https://randomuser.me/api/portraits/men/71.jpg',
    verified: true,
    isPrivate: true,
    lastSeenAt: daysAgo(2),
  },
  {
    firstname: 'Hannah',
    lastname: 'Berg',
    email: 'hannah.berg@socialhub.dev',
    bio: 'Minimalist living, Nordic hikes, and slow mornings.',
    avatarUrl: 'https://randomuser.me/api/portraits/women/74.jpg',
    verified: true,
    isPrivate: false,
    lastSeenAt: daysAgo(2),
  },
  {
    firstname: 'Daniel',
    lastname: 'Cho',
    email: 'daniel.cho@socialhub.dev',
    bio: 'Cloud architect & Kubernetes wrangler.',
    avatarUrl: 'https://randomuser.me/api/portraits/men/81.jpg',
    verified: false,
    isPrivate: false,
    lastSeenAt: daysAgo(3),
  },
  {
    firstname: 'Nadia',
    lastname: 'Kowalski',
    email: 'nadia.kowalski@socialhub.dev',
    bio: 'Illustrator & motion designer. Making pixels dance.',
    avatarUrl: 'https://randomuser.me/api/portraits/women/82.jpg',
    verified: true,
    isPrivate: false,
    lastSeenAt: daysAgo(4),
  },
  {
    firstname: 'Sam',
    lastname: 'Taylor',
    email: 'sam.taylor@socialhub.dev',
    bio: 'Fitness coach & marathoner. Consistency beats intensity.',
    avatarUrl: 'https://randomuser.me/api/portraits/men/86.jpg',
    verified: false,
    isPrivate: true,
    lastSeenAt: daysAgo(5),
  },
  {
    firstname: 'Priya',
    lastname: 'Nair',
    email: 'priya.nair@socialhub.dev',
    bio: 'AI safety & ethics researcher. Tea > coffee.',
    avatarUrl: 'https://randomuser.me/api/portraits/women/90.jpg',
    verified: true,
    isPrivate: false,
    lastSeenAt: hoursAgo(6),
  },
];

const SEED_POSTS: Array<{
  authorIdx: number;
  content: string;
  images: string[];
  hoursAgo: number;
  deleted?: boolean;
}> = [
  {
    authorIdx: 0,
    content:
      'Just shipped a brand-new GraphQL subscription layer with Redis Pub/Sub. Latency dropped under 15ms across the board!',
    images: ['https://picsum.photos/seed/code-setup/1200/800'],
    hoursAgo: 1,
  },
  {
    authorIdx: 1,
    content:
      'Spent the morning refining our design tokens and micro-interactions. Subtlety in spacing makes all the difference.',
    images: [
      'https://picsum.photos/seed/ui-design-1/1200/800',
      'https://picsum.photos/seed/ui-design-2/1200/800',
    ],
    hoursAgo: 2,
  },
  {
    authorIdx: 2,
    content:
      'Caught the fog rolling over the ridge right at sunrise. Worth waking up at 4:45 AM for this view.',
    images: [
      'https://picsum.photos/seed/misty-ridge/1200/800',
      'https://picsum.photos/seed/sunrise-valley/1200/800',
      'https://picsum.photos/seed/alpine-trail/1200/800',
    ],
    hoursAgo: 4,
  },
  {
    authorIdx: 3,
    content:
      '72-hour cold-fermented sourdough boule fresh out of the Dutch oven. That blistered crust never gets old.',
    images: [
      'https://picsum.photos/seed/sourdough-1/1200/800',
      'https://picsum.photos/seed/sourdough-2/1200/800',
    ],
    hoursAgo: 6,
  },
  {
    authorIdx: 4,
    content:
      'Finally finished hand-lubing switches for my split ergonomic keyboard. Typing feels like butter now.',
    images: ['https://picsum.photos/seed/mech-keyboard/1200/800'],
    hoursAgo: 8,
  },
  {
    authorIdx: 5,
    content:
      'Quick ink & watercolor sketch from the riverside café today. Trying to capture light before it shifts.',
    images: ['https://picsum.photos/seed/sketchbook-art/1200/800'],
    hoursAgo: 10,
  },
  {
    authorIdx: 6,
    content:
      'Working on dynamic weather shaders for our indie RPG. Rain ripples on cobblestones are finally looking right!',
    images: ['https://picsum.photos/seed/game-art/1200/800'],
    hoursAgo: 12,
  },
  {
    authorIdx: 7,
    content:
      'Rainy afternoon essentials: jazz on vinyl, a fresh pot of oolong, and 200 pages left in this novel.',
    images: [
      'https://picsum.photos/seed/vinyl-record/1200/800',
      'https://picsum.photos/seed/cozy-reading/1200/800',
    ],
    hoursAgo: 15,
  },
  {
    authorIdx: 8,
    content:
      'Hot take: clean data pipelines are 10x more valuable than chasing the newest model architecture.',
    images: [],
    hoursAgo: 18,
  },
  {
    authorIdx: 9,
    content:
      'Repotted my monstera and three calatheas this weekend. The living room officially looks like a greenhouse.',
    images: [
      'https://picsum.photos/seed/indoor-plants-1/1200/800',
      'https://picsum.photos/seed/indoor-plants-2/1200/800',
    ],
    hoursAgo: 20,
  },
  {
    authorIdx: 10,
    content:
      '85km gravel ride through the forest before noon. Nothing clears the head quite like dirt roads and espresso.',
    images: [
      'https://picsum.photos/seed/gravel-bike/1200/800',
      'https://picsum.photos/seed/forest-road/1200/800',
      'https://picsum.photos/seed/espresso-stop/1200/800',
    ],
    hoursAgo: 24,
  },
  {
    authorIdx: 11,
    content:
      'Morning light hitting the terracotta rooftops in Bologna. Could stay in this neighborhood forever.',
    images: [
      'https://picsum.photos/seed/bologna-1/1200/800',
      'https://picsum.photos/seed/bologna-2/1200/800',
      'https://picsum.photos/seed/bologna-3/1200/800',
      'https://picsum.photos/seed/bologna-4/1200/800',
    ],
    hoursAgo: 28,
  },
  {
    authorIdx: 12,
    content:
      'Patched a new ambient pad on the analog synth tonight. Sometimes happy accidents make the whole track.',
    images: ['https://picsum.photos/seed/synth-studio/1200/800'],
    hoursAgo: 32,
  },
  {
    authorIdx: 13,
    content:
      'Quiet cabin weekend by the fjord. Zero notifications, crisp air, and pine needles everywhere.',
    images: [
      'https://picsum.photos/seed/nordic-fjord/1200/800',
      'https://picsum.photos/seed/wood-cabin/1200/800',
    ],
    hoursAgo: 38,
  },
  {
    authorIdx: 14,
    content:
      'Reminder to check your database indexes before scaling your cluster vertically. Saved us 60% on CPU today.',
    images: [],
    hoursAgo: 42,
  },
  {
    authorIdx: 15,
    content:
      'New character illustration series in progress! Experimenting with warmer palettes and bold ink lines.',
    images: ['https://picsum.photos/seed/illustration-art/1200/800'],
    hoursAgo: 48,
  },
  {
    authorIdx: 16,
    content:
      'Half-marathon prep week 8 complete: 18km tempo run in the rain. Legs are heavy, mindset is sharp.',
    images: ['https://picsum.photos/seed/running-track/1200/800'],
    hoursAgo: 54,
  },
  {
    authorIdx: 17,
    content:
      'Reading through three new interpretability papers over chai. Fascinating progress on mechanistic circuits.',
    images: [],
    hoursAgo: 60,
  },
  {
    authorIdx: 0,
    content:
      'Weekend hike up Eagle Peak. The city skyline looked tiny from the summit.',
    images: [
      'https://picsum.photos/seed/mountain-peak/1200/800',
      'https://picsum.photos/seed/city-horizon/1200/800',
    ],
    hoursAgo: 72,
  },
  {
    authorIdx: 1,
    content:
      'Why do the best UI breakthroughs always happen right when you delete half the elements on the screen?',
    images: [],
    hoursAgo: 80,
  },
  {
    authorIdx: 2,
    content:
      'Night photography walk downtown after the rain. Neon reflections on wet asphalt never fail.',
    images: [
      'https://picsum.photos/seed/neon-street/1200/800',
      'https://picsum.photos/seed/rainy-city/1200/800',
    ],
    hoursAgo: 90,
  },
  {
    authorIdx: 3,
    content:
      'Homemade ramen broth simmered for 14 hours. Topped with ajitama egg, charred corn, and chili oil.',
    images: ['https://picsum.photos/seed/ramen-bowl/1200/800'],
    hoursAgo: 100,
  },
  {
    authorIdx: 5,
    content:
      'Visited the brutalist concrete museum wing today. The geometry of shadows at 3 PM is unreal.',
    images: [
      'https://picsum.photos/seed/brutalist-arch/1200/800',
      'https://picsum.photos/seed/museum-light/1200/800',
    ],
    hoursAgo: 112,
  },
  {
    authorIdx: 6,
    content:
      'Playtest night with friends! Watching people break your level design in 30 seconds is humbling and hilarious.',
    images: [],
    hoursAgo: 125,
  },
  {
    authorIdx: 8,
    content:
      'Built an interactive xG shot-map dashboard for the weekend fixtures. Football + visualization = bliss.',
    images: ['https://picsum.photos/seed/analytics-chart/1200/800'],
    hoursAgo: 140,
  },
  {
    authorIdx: 9,
    content:
      'First bloom on my orchid after eight months of patience!',
    images: ['https://picsum.photos/seed/orchid-bloom/1200/800'],
    hoursAgo: 155,
  },
  {
    authorIdx: 10,
    content:
      'Dialed in a new Ethiopian washed single-origin pour-over. Notes of bergamot and jasmine.',
    images: ['https://picsum.photos/seed/pour-over/1200/800'],
    hoursAgo: 170,
  },
  {
    authorIdx: 11,
    content:
      'Thrown 12 stoneware mugs on the wheel today. Glazing session next Saturday!',
    images: [
      'https://picsum.photos/seed/pottery-wheel/1200/800',
      'https://picsum.photos/seed/ceramic-mugs/1200/800',
    ],
    hoursAgo: 190,
  },
  {
    authorIdx: 13,
    content:
      'Decluttered my entire desk setup. Just a monitor, lamp, notebook, and coffee.',
    images: ['https://picsum.photos/seed/minimal-desk/1200/800'],
    hoursAgo: 210,
  },
  {
    authorIdx: 15,
    content:
      'Exploring isometric cityscapes in vector art. Loving the crisp shadows.',
    images: ['https://picsum.photos/seed/isometric-art/1200/800'],
    hoursAgo: 230,
  },
  {
    authorIdx: 17,
    content:
      'Grateful for communities where people share honest feedback and lift each other up.',
    images: [],
    hoursAgo: 250,
  },
  {
    authorIdx: 0,
    content:
      'Draft post that was later removed by author.',
    images: [],
    hoursAgo: 300,
    deleted: true,
  },
];

const COMMENT_TEMPLATES = [
  'This looks incredible! Love the attention to detail.',
  'Couldn’t agree more. Huge fan of this approach!',
  'Whoa, the lighting in that second shot is unreal.',
  'Saving this for inspiration later!',
  'How long did this take you to put together?',
  'Literally made my day seeing this on the feed.',
  'Absolute perfection. Keep sharing these!',
  'Wait, I need to try this myself this weekend.',
  'So clean! What tools or setup did you use?',
  'Haha, been there! Totally relatable.',
  'The composition here is next level.',
  'Thanks for sharing this—super helpful perspective.',
];

const REPLY_TEMPLATES = [
  'Thank you! Really appreciate the kind words.',
  'It took a couple of weekends, totally worth it though!',
  'Right?! I was surprised how well it turned out too.',
  'Let me know if you try it out—happy to share tips!',
  'Haha glad I’m not the only one!',
  'Sent you the details in DM!',
];

async function main() {
  console.log('🌱 Starting database seed...');

  // Clear existing data in reverse dependency order for clean idempotency
  await prisma.$transaction([
    prisma.notification.deleteMany(),
    prisma.message.deleteMany(),
    prisma.chatroomUser.deleteMany(),
    prisma.chatroom.deleteMany(),
    prisma.reaction.deleteMany(),
    prisma.comment.deleteMany(),
    prisma.savedPost.deleteMany(),
    prisma.postReport.deleteMany(),
    prisma.notInterestedPost.deleteMany(),
    prisma.postImage.deleteMany(),
    prisma.post.deleteMany(),
    prisma.follower.deleteMany(),
    prisma.credential.deleteMany(),
    prisma.user.deleteMany(),
  ]);

  const defaultPasswordHash = await bcrypt.hash('Password123!', 10);

  // 1. Create Users & Credentials
  const users: User[] = [];
  for (let i = 0; i < SEED_USERS.length; i++) {
    const u = SEED_USERS[i];
    const created = await prisma.user.create({
      data: {
        firstname: u.firstname,
        lastname: u.lastname,
        email: u.email,
        bio: u.bio,
        avatarUrl: u.avatarUrl,
        verified: u.verified,
        isPrivate: u.isPrivate,
        lastSeenAt: u.lastSeenAt,
        credential: {
          create: {
            passwordHash: defaultPasswordHash,
            twoFactorEnabled: false,
            verificationToken: u.verified ? null : `verify-${1000 + i}`,
            verificationTokenExpiry: u.verified ? null : hoursAgo(-24),
          },
        },
      },
    });
    users.push(created);
  }
  console.log(`✅ Created ${users.length} users & credentials`);

  // 2. Create Follows (ACCEPTED, PENDING, REJECTED)
  const followPairs = new Set<string>();
  const followerRecords: Array<{
    followerId: string;
    followingId: string;
    status: FollowRequestStatus;
  }> = [];

  const addFollow = (
    followerIdx: number,
    followingIdx: number,
    status: FollowRequestStatus = FollowRequestStatus.ACCEPTED,
  ) => {
    if (followerIdx === followingIdx) return;
    const key = `${followerIdx}:${followingIdx}`;
    if (followPairs.has(key)) return;
    followPairs.add(key);
    followerRecords.push({
      followerId: users[followerIdx].id,
      followingId: users[followingIdx].id,
      status,
    });
  };

  // Rich social graph around Alex (0) and Maya (1) and across everyone
  for (let i = 1; i < users.length; i++) {
    if (i <= 12) addFollow(0, i, FollowRequestStatus.ACCEPTED);
    if (i <= 14) addFollow(i, 0, FollowRequestStatus.ACCEPTED);
  }

  for (let i = 0; i < users.length; i++) {
    for (let offset = 1; offset <= 5; offset++) {
      const target = (i + offset) % users.length;
      const targetUser = SEED_USERS[target];
      if (targetUser.isPrivate && (i + offset) % 2 === 0) {
        addFollow(i, target, FollowRequestStatus.PENDING);
      } else {
        addFollow(i, target, FollowRequestStatus.ACCEPTED);
      }
    }
  }

  // Explicit pending & rejected follow requests for testing
  addFollow(14, 4, FollowRequestStatus.PENDING);
  addFollow(15, 7, FollowRequestStatus.PENDING);
  addFollow(16, 12, FollowRequestStatus.PENDING);
  addFollow(17, 16, FollowRequestStatus.REJECTED);
  addFollow(13, 4, FollowRequestStatus.REJECTED);

  await prisma.follower.createMany({ data: followerRecords });
  console.log(`✅ Created ${followerRecords.length} follow relationships`);

  // 3. Create Posts & PostImages
  const posts: Post[] = [];
  for (const p of SEED_POSTS) {
    const createdAt = hoursAgo(p.hoursAgo);
    const created = await prisma.post.create({
      data: {
        content: p.content,
        createdById: users[p.authorIdx].id,
        createdAt,
        updatedAt: createdAt,
        deletedAt: p.deleted ? hoursAgo(p.hoursAgo - 5) : null,
        images:
          p.images.length > 0
            ? {
                create: p.images.map((url) => ({ url })),
              }
            : undefined,
      },
    });
    posts.push(created);
  }
  const activePosts = posts.filter((p) => !p.deletedAt);
  console.log(`✅ Created ${posts.length} posts with online images`);

  // 4. Create Comments & Nested Replies
  const topComments: Array<{ comment: Comment; post: Post }> = [];
  for (let i = 0; i < activePosts.length; i++) {
    const post = activePosts[i];
    const numComments = 2 + (i % 3); // 2 to 4 comments per post
    for (let c = 0; c < numComments; c++) {
      const commenterIdx = (i + c + 1) % users.length;
      const comment = await prisma.comment.create({
        data: {
          content: COMMENT_TEMPLATES[(i + c) % COMMENT_TEMPLATES.length],
          postId: post.id,
          createdById: users[commenterIdx].id,
          createdAt: hoursAgo(Math.max(0.2, (i % 10) + 0.5 - c * 0.1)),
        },
      });
      topComments.push({ comment, post });
    }
  }

  // Add replies to ~half of the top-level comments
  const replies: Array<{
    reply: Comment;
    parentComment: Comment;
    post: Post;
  }> = [];
  for (let i = 0; i < topComments.length; i += 2) {
    const { comment, post } = topComments[i];
    const replierId = post.createdById;
    const reply = await prisma.comment.create({
      data: {
        content: REPLY_TEMPLATES[i % REPLY_TEMPLATES.length],
        postId: post.id,
        createdById: replierId,
        parentId: comment.id,
        createdAt: hoursAgo(0.2),
      },
    });
    replies.push({ reply, parentComment: comment, post });
  }

  // Soft-deleted comment sample
  if (activePosts.length > 0) {
    await prisma.comment.create({
      data: {
        content: 'Deleted comment content',
        postId: activePosts[0].id,
        createdById: users[2].id,
        deletedAt: hoursAgo(0.1),
      },
    });
  }
  console.log(
    `✅ Created ${topComments.length} comments and ${replies.length} replies`,
  );

  // 5. Create Reactions (all ReactionType variants)
  const reactionTypes: ReactionType[] = [
    ReactionType.LIKE,
    ReactionType.LOVE,
    ReactionType.HAHA,
    ReactionType.WOW,
    ReactionType.SAD,
  ];
  const createdReactions: Array<{ reaction: Reaction; post: Post }> = [];
  for (let i = 0; i < activePosts.length; i++) {
    const post = activePosts[i];
    const numReactions = 3 + (i % 5); // 3 to 7 reactions per post
    for (let r = 0; r < numReactions; r++) {
      const reactor = users[(i * 3 + r + 1) % users.length];
      if (reactor.id === post.createdById && r === 0) continue;
      try {
        const reaction = await prisma.reaction.create({
          data: {
            type: reactionTypes[(i + r) % reactionTypes.length],
            postId: post.id,
            createdById: reactor.id,
          },
        });
        createdReactions.push({ reaction, post });
      } catch {
        // ignore duplicate pair
      }
    }
  }
  console.log(`✅ Created ${createdReactions.length} reactions`);

  // 6. Create SavedPosts, PostReports, NotInterestedPosts
  const savedRecords: Array<{ userId: string; postId: string }> = [];
  for (let u = 0; u < 10; u++) {
    for (let k = 0; k < 3; k++) {
      const post = activePosts[(u * 2 + k + 1) % activePosts.length];
      savedRecords.push({ userId: users[u].id, postId: post.id });
    }
  }
  await prisma.savedPost.createMany({
    data: savedRecords,
    skipDuplicates: true,
  });

  await prisma.postReport.createMany({
    data: [
      {
        reporterId: users[8].id,
        postId: activePosts[14].id,
        reason: 'Off-topic promotional content',
      },
      {
        reporterId: users[9].id,
        postId: activePosts[19].id,
        reason: 'Duplicate post in feed',
      },
      {
        reporterId: users[4].id,
        postId: activePosts[22].id,
        reason: 'Misleading information',
      },
    ],
  });

  const notInterestedRecords: Array<{ userId: string; postId: string }> = [];
  for (let u = 0; u < 6; u++) {
    const post = activePosts[(u + 15) % activePosts.length];
    notInterestedRecords.push({ userId: users[u].id, postId: post.id });
  }
  await prisma.notInterestedPost.createMany({
    data: notInterestedRecords,
    skipDuplicates: true,
  });
  console.log('✅ Created saved posts, post reports, and not-interested entries');

  // 7. Create Notifications (covering all NotificationType variants)
  const notificationsData: Prisma.NotificationCreateManyInput[] = [];

  // LOGIN notifications
  notificationsData.push({
    type: NotificationType.LOGIN,
    recipientId: users[0].id,
    actorId: users[0].id,
    metadata: { device: 'Chrome on Windows', location: 'San Francisco, US' },
    isRead: true,
    readAt: hoursAgo(2),
    createdAt: hoursAgo(3),
  });

  // REACTION_ON_POST notifications
  for (let i = 0; i < Math.min(12, createdReactions.length); i++) {
    const { reaction, post } = createdReactions[i];
    if (reaction.createdById === post.createdById) continue;
    notificationsData.push({
      type: NotificationType.REACTION_ON_POST,
      recipientId: post.createdById,
      actorId: reaction.createdById,
      postId: post.id,
      reactionId: reaction.id,
      metadata: { reactionType: reaction.type },
      isRead: i % 3 === 0,
      readAt: i % 3 === 0 ? hoursAgo(0.5) : null,
      createdAt: hoursAgo(1 + i * 0.2),
    });
  }

  // COMMENT_ON_POST notifications
  for (let i = 0; i < Math.min(12, topComments.length); i++) {
    const { comment, post } = topComments[i];
    if (comment.createdById === post.createdById) continue;
    notificationsData.push({
      type: NotificationType.COMMENT_ON_POST,
      recipientId: post.createdById,
      actorId: comment.createdById,
      postId: post.id,
      commentId: comment.id,
      metadata: { excerpt: comment.content.slice(0, 60) },
      isRead: i % 2 === 0,
      readAt: i % 2 === 0 ? hoursAgo(0.3) : null,
      createdAt: hoursAgo(0.8 + i * 0.2),
    });
  }

  // REPLY_ON_COMMENT notifications
  for (let i = 0; i < Math.min(8, replies.length); i++) {
    const { reply, parentComment, post } = replies[i];
    if (reply.createdById === parentComment.createdById) continue;
    notificationsData.push({
      type: NotificationType.REPLY_ON_COMMENT,
      recipientId: parentComment.createdById,
      actorId: reply.createdById,
      postId: post.id,
      commentId: reply.id,
      metadata: { excerpt: reply.content.slice(0, 60) },
      isRead: false,
      createdAt: hoursAgo(0.4 + i * 0.1),
    });
  }

  // NEW_FOLLOWER, FOLLOW_REQUEST, FOLLOW_ACCEPTED, POST_DELETED
  notificationsData.push(
    {
      type: NotificationType.NEW_FOLLOWER,
      recipientId: users[0].id,
      actorId: users[1].id,
      isRead: false,
      createdAt: hoursAgo(1.5),
    },
    {
      type: NotificationType.NEW_FOLLOWER,
      recipientId: users[0].id,
      actorId: users[2].id,
      isRead: true,
      readAt: hoursAgo(1),
      createdAt: hoursAgo(5),
    },
    {
      type: NotificationType.FOLLOW_REQUEST,
      recipientId: users[4].id,
      actorId: users[14].id,
      isRead: false,
      createdAt: hoursAgo(2),
    },
    {
      type: NotificationType.FOLLOW_ACCEPTED,
      recipientId: users[0].id,
      actorId: users[4].id,
      isRead: false,
      createdAt: hoursAgo(0.5),
    },
    {
      type: NotificationType.POST_DELETED,
      recipientId: users[0].id,
      actorId: users[0].id,
      metadata: { reason: 'Removed by author' },
      isRead: true,
      readAt: hoursAgo(10),
      createdAt: hoursAgo(12),
    },
  );

  await prisma.notification.createMany({ data: notificationsData });
  console.log(`✅ Created ${notificationsData.length} notifications`);

  // 8. Create Chatrooms (DMs + Group Chats), Memberships, and Messages
  const dmPairs: Array<[number, number, string[]]> = [
    [
      0,
      1,
      [
        'Hey Maya! Loved the new design tokens you posted.',
        'Thanks Alex! Want to review the mobile feed spacing later?',
        'Definitely, ping me after 3 PM!',
      ],
    ],
    [
      0,
      2,
      [
        'Liam, what lens did you use for the ridge sunrise shot?',
        '24-70mm f/2.8 at 35mm! Shot right before the fog lifted.',
        'Looks crisp. Let’s do a photo walk next Saturday.',
      ],
    ],
    [
      0,
      3,
      [
        'Sofia, your sourdough crust looks amazing. Any hydration tips?',
        'Start at 75% hydration and do 4 sets of stretch-and-folds!',
      ],
    ],
    [
      1,
      5,
      [
        'Zara, your architectural sketches are inspiring.',
        'Thank you Maya! Let’s collaborate on an editorial layout soon.',
      ],
    ],
    [
      2,
      10,
      [
        'Lucas, great gravel route! Could you share the GPX file?',
        'Sure thing, sending it over tonight.',
      ],
    ],
    [
      6,
      15,
      [
        'Nadia, are you available for some UI sprite concepts?',
        'Yes! Send me the moodboard whenever you’re ready.',
      ],
    ],
  ];

  let messageCount = 0;
  for (let d = 0; d < dmPairs.length; d++) {
    const [u1, u2, msgs] = dmPairs[d];
    const room = await prisma.chatroom.create({
      data: {
        isGroup: false,
        createdById: users[u1].id,
        memberships: {
          create: [
            {
              userId: users[u1].id,
              role: ChatroomRole.MEMBER,
              lastReadAt: hoursAgo(0.5),
            },
            {
              userId: users[u2].id,
              role: ChatroomRole.MEMBER,
              lastReadAt: hoursAgo(1),
            },
          ],
        },
      },
    });

    for (let m = 0; m < msgs.length; m++) {
      const senderId = m % 2 === 0 ? users[u1].id : users[u2].id;
      await prisma.message.create({
        data: {
          content: msgs[m],
          userId: senderId,
          chatroomId: room.id,
          createdAt: hoursAgo(msgs.length - m),
        },
      });
      messageCount++;
    }
    // Add an image message in the first two DMs
    if (d < 2) {
      await prisma.message.create({
        data: {
          content: 'Check this out!',
          imageUrl: `https://picsum.photos/seed/dm-photo-${d}/900/600`,
          userId: users[u2].id,
          chatroomId: room.id,
          createdAt: hoursAgo(0.2),
        },
      });
      messageCount++;
    }
  }

  // Group Chatrooms
  const groupConfigs: Array<{
    name: string;
    avatarUrl: string;
    ownerIdx: number;
    members: Array<{ idx: number; role: ChatroomRole; muted: boolean }>;
    messages: Array<{
      sender: number;
      content: string | null;
      imageUrl?: string;
      isEdited?: boolean;
    }>;
  }> = [
    {
      name: 'Design & Engineering',
      avatarUrl: 'https://picsum.photos/seed/group-design/400/400',
      ownerIdx: 0,
      members: [
        { idx: 0, role: ChatroomRole.OWNER, muted: false },
        { idx: 1, role: ChatroomRole.ADMIN, muted: false },
        { idx: 4, role: ChatroomRole.MODERATOR, muted: false },
        { idx: 6, role: ChatroomRole.MEMBER, muted: false },
        { idx: 14, role: ChatroomRole.MEMBER, muted: true },
      ],
      messages: [
        { sender: 0, content: 'Welcome to the Design & Engineering room!' },
        { sender: 1, content: 'Just uploaded the new Figma component specs.' },
        {
          sender: 4,
          content: 'Backend GraphQL types are aligned with the new schema.',
        },
        {
          sender: 6,
          content: null,
          imageUrl: 'https://picsum.photos/seed/chat-wireframe/900/600',
        },
        {
          sender: 1,
          content: 'Clean! Let’s ship this in the next sprint.',
          isEdited: true,
        },
      ],
    },
    {
      name: 'Weekend Photographers',
      avatarUrl: 'https://picsum.photos/seed/group-photo/400/400',
      ownerIdx: 2,
      members: [
        { idx: 2, role: ChatroomRole.OWNER, muted: false },
        { idx: 0, role: ChatroomRole.MEMBER, muted: false },
        { idx: 5, role: ChatroomRole.ADMIN, muted: false },
        { idx: 7, role: ChatroomRole.MEMBER, muted: false },
        { idx: 11, role: ChatroomRole.MEMBER, muted: false },
      ],
      messages: [
        { sender: 2, content: 'Who’s up for a sunrise shoot this Sunday?' },
        { sender: 11, content: 'Count me in! Bringing my 35mm film body.' },
        {
          sender: 5,
          content: 'Here’s a location scout from yesterday:',
          imageUrl: 'https://picsum.photos/seed/scout-photo/900/600',
        },
      ],
    },
    {
      name: 'Coffee & Sourdough Club',
      avatarUrl: 'https://picsum.photos/seed/group-coffee/400/400',
      ownerIdx: 3,
      members: [
        { idx: 3, role: ChatroomRole.OWNER, muted: false },
        { idx: 10, role: ChatroomRole.ADMIN, muted: false },
        { idx: 0, role: ChatroomRole.MEMBER, muted: false },
        { idx: 13, role: ChatroomRole.MEMBER, muted: false },
      ],
      messages: [
        { sender: 3, content: 'Drop your favorite local roasters below!' },
        { sender: 10, content: 'Just got a bag of washed Kenya AA—super bright.' },
        { sender: 13, content: 'Nothing beats a fresh croissant with pour-over.' },
      ],
    },
  ];

  for (const g of groupConfigs) {
    const room = await prisma.chatroom.create({
      data: {
        name: g.name,
        isGroup: true,
        avatarUrl: g.avatarUrl,
        createdById: users[g.ownerIdx].id,
        memberships: {
          create: g.members.map((m) => ({
            userId: users[m.idx].id,
            role: m.role,
            isMuted: m.muted,
            lastReadAt: hoursAgo(0.5),
          })),
        },
      },
    });

    for (let m = 0; m < g.messages.length; m++) {
      const msg = g.messages[m];
      await prisma.message.create({
        data: {
          content: msg.content,
          imageUrl: msg.imageUrl ?? null,
          isEdited: msg.isEdited ?? false,
          userId: users[msg.sender].id,
          chatroomId: room.id,
          createdAt: hoursAgo(g.messages.length - m),
        },
      });
      messageCount++;
    }
  }

  console.log(
    `✅ Created ${dmPairs.length} DM rooms, ${groupConfigs.length} group rooms, and ${messageCount} messages`,
  );
  console.log('🎉 Database seed completed successfully!');
  console.log('🔑 Demo login: alex.rivera@socialhub.dev / Password123!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
