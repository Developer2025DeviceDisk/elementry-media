import snapshot from '../../../Backend/content/site-content.json' with { type: 'json' };
export const featuredProductVideos = snapshot.videos.map((video) => ({
  title: video.name,
  youtubeId: new URL(video.url).searchParams.get('v')!,
  source: video.source,
}));
export const posts = snapshot.blogs.map((post) => ({
  ...post,
  title: post.name,
  sections: post.content.split(/\n\n(?=## )/).map((block) => {
    const [heading, ...paragraphs] = block.split('\n\n');
    return { title: heading.replace(/^## /, ''), paragraphs };
  }),
}));
