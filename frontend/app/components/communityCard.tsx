import React from 'react'
import type { Community } from '~/types/types'
import TopicPill from './TopicPill';
import { Users } from 'lucide-react';

const CommunityCard = ({ community }: { community: Community }) => {
    
    const formatMemberCount = (count: number) => {
        if (count >= 1000000) {
          return `${(count / 1000000).toFixed(1)}mil`;
        } else if (count >= 1000) {
          return `${(count / 1000).toFixed(1)}k`;
        }
        return count.toString();
      };

  return (
    <div
        key={community._id}
        className='community-card community-card--medium'
        onClick={() => window.location.href = `/community/${community._id}`}
    >
        <div className='community-card__body'>
        <div className='community-card__header'>
            <div className='community-card__badge'>
            {community.picture ? (
              <img 
                  src={community.picture} 
                  alt={community.title}
                  className='community-card__badge-image'
              />
            ) : (
              <Users size={24} className="text-black" />
            )}
            </div>
            <div className='community-card__content'>
            <div className='community-card__eyebrow'>UI / UX Design</div>
            <div className='community-card__title-row'>
                <h3 className='community-card__title'>{community.title}</h3>
                <div className='community-card__meta'>{formatMemberCount(community.members?.length)} members</div>
            </div>  

            <div className='community-card__description'>
                {community.description || 'Join this community to connect with like-minded people'}
            </div>
            {community.topics && community.topics.length > 0 && (
                <div className='community-card__topics'>
                {community.topics.map((topicName) => (
                    <TopicPill
                    key={topicName}
                    topicName={topicName}
                    size="small"
                    variant="default"
                    />
                ))}
                </div>
            )}
            </div>
        </div>
        </div>
    </div>
  )
}

export default CommunityCard
