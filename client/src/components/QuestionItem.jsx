import { Link } from 'react-router-dom';
import { Avatar, TagChip, TimeAgo, compact, UserLink } from '../ui';

export default function QuestionItem({ q }) {
  const hexClass = q.hasAccepted ? 'accepted' : q.answerCount > 0 ? 'answered' : '';
  return (
    <article className="qitem">
      <div className="qstats">
        <div className={`hex ${hexClass}`} title={q.hasAccepted ? 'Has an accepted answer' : `${q.answerCount} answers`}>
          {q.answerCount}
        </div>
        <span><b>{q.score}</b> {Math.abs(q.score) === 1 ? 'vote' : 'votes'}</span>
        <span><b>{compact(q.views)}</b> views</span>
      </div>
      <div>
        <h3>
          <Link to={`/questions/${q.id}`}>{q.title}</Link>
          {q.isClosed && <span className="closed-pill">closed</span>}
        </h3>
        <p className="ex">{q.excerpt}</p>
        <div className="qmeta">
          <div className="tags">{q.tags.map((t) => <TagChip key={t} name={t} />)}</div>
          <div className="byline">
            <Avatar user={q.author} size={20} />
            <UserLink user={q.author} />
            <span className="rep">{compact(q.author.reputation)}</span>
            <span>asked <TimeAgo date={q.createdAt} /></span>
          </div>
        </div>
      </div>
    </article>
  );
}
