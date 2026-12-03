export const posts = [
  {
    slug: 'planning-your-live-streaming-workflow',
    title: 'Plan a live stream from camera to screen',
    category: 'Live production',
    readTime: '4 min read',
    image: '/images/products/mine-a5/camera.png',
    excerpt:
      'A practical checklist for your source, connection, destination and backup plan before you go live.',
    sections: [
      {
        title: 'Start with the audience and destination',
        paragraphs: [
          'Before choosing equipment, write down where the audience will watch, how long the event will run and whether you need a recording. A single camera interview, a classroom session and a multi-camera conference each place different demands on the production team.',
          'Confirm the streaming platform and account permissions early. Check its accepted input formats and event setup, then make a private test stream. A successful local preview does not tell you whether viewers can hear and see the final output.',
        ],
      },
      {
        title: 'Map every connection',
        paragraphs: [
          'Draw the path from camera and microphone to encoder, network and viewing destination. Note the signal format at each step. Check the exact connectors, supported resolutions, audio routing and power requirements rather than assuming that two devices will work together.',
          'For an outdoor production, check coverage at the actual location. A bonding setup can combine compatible connections, but it still depends on the networks available on site. Test with the intended SIM cards, cables and stream settings before the event.',
        ],
      },
      {
        title: 'Prepare a repeatable rehearsal',
        paragraphs: [
          'Run a rehearsal long enough to expose battery, heat, audio and connectivity issues. Ask someone outside the production network to check the audience experience. Listen on headphones and confirm that speech stays synchronized with the picture.',
          'Prepare a fallback: spare power, a local recording and a way to tell viewers about an interruption. Keep a short checklist of the startup order, stream credentials and shutdown steps in a secure place accessible to the operator.',
        ],
      },
      {
        title: 'Choose equipment around the workflow',
        paragraphs: [
          'A compact streaming camera may simplify a small field setup, while a separate encoder can suit an existing camera system. Match the choice to the operator, the event and the connections you have tested. Our team can help map the complete workflow before you select products.',
        ],
      },
    ],
  },
  {
    slug: 'choosing-a-video-decoder',
    title: 'What to check when choosing a video decoder',
    category: 'Equipment guide',
    readTime: '3 min read',
    image: '/images/products/cndlive-d1/front-angle.jpg',
    excerpt:
      'Match network streams, output formats and your production equipment with a clear compatibility checklist.',
    sections: [
      {
        title: 'Define the receiving end',
        paragraphs: [
          'A video decoder turns a compatible network video stream into a signal that downstream equipment can use. Start by identifying the monitor, switcher, recorder or display system at the receiving end. Its input capabilities determine what output you need from the decoder.',
          'Write down the required connector, resolution and frame rate. A device with multiple outputs may support different maximum formats on each one. Check the specification for the exact output you intend to use.',
        ],
      },
      {
        title: 'Match the stream and the network',
        paragraphs: [
          'Confirm the source codec, transport protocol and audio format with the sender. Similar product descriptions do not guarantee that every operating mode is compatible. Some features depend on firmware, licensing or additional configuration.',
          'Test the intended path through routers and firewalls. Plan addressing, credentials and bandwidth with the network team. For remote links, include time to measure the delay and tune the sender and receiver together.',
        ],
      },
      {
        title: 'Think beyond the picture',
        paragraphs: [
          'Check audio monitoring, power, mounting, ventilation and access to the configuration interface. Decide who will change sources or recover the connection during a production. A familiar control method can be as useful as an extra feature.',
          'Before ordering, share the source and destination model numbers with your supplier. Ask for a compatibility check using the intended signal format, then rehearse the complete chain. Keep a record of the working settings for future events.',
        ],
      },
    ],
  },
  {
    slug: 'building-a-practical-lecture-capture-space',
    title: 'Build a lecture capture space people can use',
    category: 'Education & enterprise',
    readTime: '3 min read',
    image: '/images/products/mine-a320h/front-angle.jpg',
    excerpt:
      'Bring audio, framing and everyday operation together for clearer teaching and dependable recordings.',
    sections: [
      {
        title: 'Begin with the teaching session',
        paragraphs: [
          'Watch how the room is used before designing its technology. Does the presenter move around, write on a board or switch between slides and demonstrations? Decide which of these activities remote students need to see and hear.',
          'Identify the operator. A room run by a dedicated technician can support a different control system from a room where each teacher starts their own session. Keep common tasks visible and make the start and stop sequence easy to follow.',
        ],
      },
      {
        title: 'Give audio the same attention as video',
        paragraphs: [
          'Choose microphone placement around the presenter and the room acoustics. Check speech from the back of the room and through the remote connection. If students ask questions, plan how those voices will reach the recording too.',
          'Frame the camera so that important writing and demonstrations stay readable. Test lighting at the time of day the room will be used. Avoid making the presenter stand in an awkward spot just to stay visible on camera.',
        ],
      },
      {
        title: 'Make the handover part of the project',
        paragraphs: [
          'Test slides, microphone, camera, remote participation and recording together. Agree where recordings are stored, who can access them and how consent is handled. Confirm these decisions with the institution before routine use.',
          'Provide a short room guide and hands-on training using a real lesson. Label connections clearly and keep a support contact available. A successful installation should help the teaching team repeat the workflow with confidence.',
        ],
      },
    ],
  },
] as const;

export function findPost(slug: string) {
  return posts.find((post) => post.slug === slug);
}
