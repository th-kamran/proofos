/** The shape of most pages: a large heading, the blocks of the day, then rows. */
export default function Loading() {
  return <div role="status" className="grid gap-10"><span className="sr-only">Loading</span>
    <div className="wait h-12 w-3/5 max-w-md rounded-md lg:h-16" /><div className="flex gap-1.5">{[6, 3, 3, 1, 1].map((w, i) => <div key={i} className="wait h-12 rounded-[2px]" style={{ flex: `${w} 1 0` }} />)}</div>
    <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]"><div className="grid gap-5">{[0, 1, 2, 3].map(i => <div key={i} className="wait h-11 rounded-md" />)}</div><div className="wait h-52 rounded-md max-lg:hidden" /></div></div>;
}
