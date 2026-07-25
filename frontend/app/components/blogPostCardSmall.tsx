import { MessageCircle, ThumbsUp } from 'lucide-react'
import { Share2 } from 'lucide-react'
import { Bookmark } from 'lucide-react'
import React from 'react'
import type { Blog } from '~/types/types'

const BlogPostCardSmall = ({blog} : {blog: Blog}) => {
  const formattedDate = new Date(blog.releaseDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    
  return (
    <div 
    key={blog._id} 
    className='blogpost-card blogpost-card--small'
    onClick={() => window.location.href = `/blog/${blog._id}`}
    >
        <div className='blogpost-card__media'>
            <img 
                src={`https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1200&q=80`} 
                alt={blog.title}
                className='blogpost-card__media-image'
            />
        </div>
        <div className='blogpost-card__body'>
            <div className='blogpost-card__eyebrow'>Featured Story</div>
            <h3 className='blogpost-card__title line-clamp-2'>{blog.title}</h3>
            <div className='blogpost-card__meta'>{formattedDate}</div>
            <div className='blogpost-card__stats'>
                    <span className='blogpost-card__stat'>
                        <ThumbsUp size={16} />
                        {blog.likes?.length || 0}
                    </span>
                    <span className='blogpost-card__stat'>
                        <MessageCircle size={16} />
                        {blog.comments?.length || 0}
                    </span>
                    <span className='blogpost-card__stat blogpost-card__stat--icon'><Share2 size={16} /></span>
                    <span className='blogpost-card__stat'><Bookmark size={16} /></span>
                </div>
        </div>
    </div>
  )
}

export default BlogPostCardSmall
