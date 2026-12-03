export interface ProductVideo {
  title: string;
  youtubeId: string;
  source: string;
}

// Product pages only show videos matched to that product's catalog SKU.
export const productVideos: Readonly<Record<string, readonly ProductVideo[]>> = {
  'MINE-A5': [
    {
      title: 'Mine A5 in action: outdoor sports live streaming',
      youtubeId: 'vuLrTGTWGJ8',
      source:
        'https://www.minemedia.tv/solutions/MiNEMedia-Your-Professional-Outdoor-Sports-Live-Streaming-Solution-Provider.html',
    },
  ],
};

// Homepage collection also includes manufacturer guides for supplied product lines.
export const featuredProductVideos: readonly ProductVideo[] = [
  ...productVideos['MINE-A5'],
  {
    title: 'SYNCO Xtalk X5: user guide',
    youtubeId: '1agERn1K1tU',
    source: 'https://www.syncoaudio.com/products/sy-xtalk',
  },
  {
    title: 'SYNCO Xtalk: pairing your headsets',
    youtubeId: 'OhaaX8WklMk',
    source: 'https://www.syncoaudio.com/products/sy-xtalk',
  },
];
