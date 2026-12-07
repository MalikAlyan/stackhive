import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { useTitle } from '../ui';

export default function Help() {
  useTitle('How StackHive works');
  const { data } = useQuery({ queryKey: ['meta'], queryFn: () => api('/meta') });
  const rep = data?.reputation;
  return (
    <main className="main wide" id="main">
      <div className="page-head"><div><h1>How StackHive works</h1><p>Reputation is a rough measure of how much the community trusts you. You earn it when people find your posts useful.</p></div></div>
      {data && (
        <div className="two-col">
          <section className="chart-card">
            <h2 style={{ marginBottom: 12 }}>Earning reputation</h2>
            <div className="mini-list">
              <div className="row"><span className="delta pos">+{rep.ANSWER_UPVOTED}</span>Your answer is upvoted</div>
              <div className="row"><span className="delta pos">+{rep.QUESTION_UPVOTED}</span>Your question is upvoted</div>
              <div className="row"><span className="delta pos">+{rep.ANSWER_ACCEPTED}</span>Your answer is accepted</div>
              <div className="row"><span className="delta pos">+{rep.ACCEPTED_AN_ANSWER}</span>You accept an answer on your question</div>
              <div className="row"><span className="delta neg">{rep.POST_DOWNVOTED}</span>Your post is downvoted</div>
            </div>
            <h2 style={{ margin: '22px 0 12px' }}>Privileges</h2>
            <div className="mini-list">
              <div className="row"><span className="delta">{data.privileges.COMMENT_ANYWHERE}</span>Comment on anyone's posts</div>
              <div className="row"><span className="delta">{data.privileges.DOWNVOTE}</span>Downvote posts that are not useful</div>
            </div>
            <p className="muted small" style={{ marginTop: 12 }}>You can always comment on your own questions and on answers to them.</p>
          </section>
          <section className="chart-card">
            <h2 style={{ marginBottom: 12 }}>Badges</h2>
            <div className="mini-list">
              {data.badges.map((b) => (
                <div className="row" key={b.name}>
                  <span className={`badge ${b.tier}`}><i />{b.name}</span>
                  <span className="muted">{b.description}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
