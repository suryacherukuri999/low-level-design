title: Design a rate limiter
sum: "At most 100 requests in a minute for each user." Three ways to count, what each one gets wrong, and why looking and counting must be one step.
words: rate limiter rate limiting throttling fixed window sliding window log token bucket leaky bucket burst quota 429 too many requests retry after per user strategy factory thread safe low level design
code: limit limit limit
---
A customer has written a small program with a mistake in it. It asks your server 5,000 times in a second. The server is busy with this one customer, and all others wait. A **rate limiter** stands at the door and says: "You had your 100 for this minute. Come back later."

> ex: Pocket money in a small box|A child gets one coin every day. The coins go into a small box, and the box holds at most five. An ice cream costs one coin. With a full box the child can buy five on one hot day. After that it is one a day. Coins that do not fit into the box are lost, so nobody can save up a hundred.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} What do we count? | "Requests of one user." | a separate count for each user
{hot} Which limit? | "For example 100 in 60 seconds. It can change." | numbers from outside
{hot} May somebody send 100 at once? | "Perhaps. Show me different rules." | the rule is an object
{good} What happens above the limit? | "Say no at once. Do not wait." | a method that answers yes or no
{hot} Many threads? | "Yes, this is the first thing every request meets." | fast, and safe
{warm} Several servers? | "Later." | mention a shared store
::

::useq The limiter is the first thing a request meets
Anna:actor | door: RateLimiter | shop: Service
0>1: request 100
1>2: go on
2-->1: answer
1-->0: 200, fine
0>1: request 101
1-->0: 429, too many requests
::

`429` is the number that web servers use for "too many requests". A good answer also says when to try again (`Retry-After`).

## Name: three ways to count
For the pictures we take a small limit: **3 requests in 10 seconds**.

**Fixed window.** Cut the time into pieces of 10 seconds. One number for each piece. When a new piece starts, the number goes back to 0. Very simple, but look at the edge:

::cells Fixed window: six in six seconds
row second: 7, 8, 9, 10, 11, 12
row window: first, first, first, second:new, second:new, second:new
row count: 1:ok, 2:ok, 3:ok, 1:hot, 2:hot, 3:hot
note: At second 10 the count starts again. So 6 requests pass between second 7 and 12.
::

**Sliding window log.** Keep the **time of each request**. For a new one, first throw away all times older than 10 seconds, then count the rest. This is exact. The price: for a limit of 10,000 you keep 10,000 times for each user.

::cells Sliding window log
row at second 12: 7, 8, 9, full:hot
row at second 17: 7:dim, 8, 9, 17:ok
note: At second 17 the 7 is just 10 seconds old and falls out. So there is room again.
::

**Token bucket.** This is the box with coins. A bucket holds at most 3 **tokens**. Every request takes one. New ones drip in slowly, here 3 in 10 seconds, so 0.3 each second. A short rush (a **burst**) is allowed, but on average nobody gets more than 0.3 a second.

::plot Tokens in the bucket
x: second
y: tokens
xt: 0, 7, 8, 9, 10, 11, 12, 17
yt: 0, 1, 2, 3
line level [good]: 0 3, 7 3, 7 2, 8 2.3, 8 1.3, 9 1.6, 9 0.6, 11 1.2, 11 0.2, 17 2, 17 1
line one is needed [dim]: 0 1, 17 1
mark 10 0.9 b: no
mark 12 0.5 b: no
::

No timer fills the bucket. The program only remembers **when it looked last**, and works out how many tokens have dripped in since then. Two numbers for each user are enough.

::cells The same seven requests, three answers
row second: 7, 8, 9, 10, 11, 12, 17
row fixed window: yes:ok, yes:ok, yes:ok, yes:ok, yes:ok, yes:ok, no:hot
row window log: yes:ok, yes:ok, yes:ok, no:hot, no:hot, no:hot, yes:ok
row token bucket: yes:ok, yes:ok, yes:ok, no:hot, yes:ok, no:hot, yes:ok
::

## Draw
::uml The classes
RateLimiter:hl@1,0 | - users: Map of name to Rule | - newRule: makes a Rule | - clock | + allow(user): boolean
interface Rule:new@1,1.5 | + allow(now): boolean
FixedWindow@0,2.8 | - window, count
SlidingLog@1,2.8 | - times: Queue
TokenBucket@2,2.8 | - tokens, last
RateLimiter --> 0..* Rule: one for each user
FixedWindow ..|> Rule
SlidingLog ..|> Rule
TokenBucket ..|> Rule
::

One `Rule` object counts for **one** user. So the limiter needs a way to make a fresh one when a new user comes. We hand in a function for that, a small [factory](factory-method.html).

## Write: the three rules
```java
import java.util.*;
import java.util.concurrent.*;
import java.util.function.*;

interface Rule { boolean allow(long now); }             // milliseconds, one user

class FixedWindow implements Rule {
    private final int max;
    private final long length;
    private long window = -1;
    private int count = 0;
    FixedWindow(int max, long length) { this.max = max; this.length = length; }

    public boolean allow(long now) {
        if (now / length != window) { window = now / length; count = 0; }
        if (count == max) return false;
        count++;
        return true;
    }
}
class SlidingLog implements Rule {
    private final int max;
    private final long length;
    private final Deque<Long> times = new ArrayDeque<>();
    SlidingLog(int max, long length) { this.max = max; this.length = length; }

    public boolean allow(long now) {
        while (!times.isEmpty() && times.peek() <= now - length) times.poll();
        if (times.size() == max) return false;
        times.add(now);
        return true;
    }
}
class TokenBucket implements Rule {
    private final int size;
    private final double perMs;
    private double tokens;
    private long last = 0;
    TokenBucket(int max, long length) {
        size = max; tokens = max; perMs = (double) max / length;
    }
    public boolean allow(long now) {
        tokens = Math.min(size, tokens + (now - last) * perMs);   // what dripped in
        last = now;
        if (tokens < 1) return false;
        tokens--;
        return true;
    }
}
```
```python
from collections import deque
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from threading import Lock
from typing import Protocol

class Rule(Protocol):
    def allow(self, now: int) -> bool: ...          # milliseconds, one user

class FixedWindow:
    def __init__(self, max: int, length: int) -> None:
        self._max = max
        self._length = length
        self._window = -1
        self._count = 0

    def allow(self, now: int) -> bool:
        if now // self._length != self._window:
            self._window = now // self._length
            self._count = 0
        if self._count == self._max:
            return False
        self._count += 1
        return True

class SlidingLog:
    def __init__(self, max: int, length: int) -> None:
        self._max = max
        self._length = length
        self._times: deque[int] = deque()

    def allow(self, now: int) -> bool:
        while self._times and self._times[0] <= now - self._length:
            self._times.popleft()
        if len(self._times) == self._max:
            return False
        self._times.append(now)
        return True

class TokenBucket:
    def __init__(self, max: int, length: int) -> None:
        self._size = max
        self._tokens = float(max)
        self._per_ms = max / length
        self._last = 0

    def allow(self, now: int) -> bool:
        dripped = (now - self._last) * self._per_ms
        self._tokens = min(self._size, self._tokens + dripped)
        self._last = now
        if self._tokens < 1:
            return False
        self._tokens -= 1
        return True
```

No rule has a lock, and no rule reads a clock. Both stand in one place, in the limiter:

```java
class RateLimiter {
    private final Map<String, Rule> users = new ConcurrentHashMap<>();
    private final Supplier<Rule> newRule;
    private final LongSupplier clock;

    RateLimiter(Supplier<Rule> newRule, LongSupplier clock) {
        this.newRule = newRule; this.clock = clock;
    }
    boolean allow(String user) {
        Rule rule = users.computeIfAbsent(user, u -> newRule.get());
        synchronized (rule) {                           // other users do not wait
            return rule.allow(clock.getAsLong());       // look and count in one step
        }
    }
}
```
```python
class RateLimiter:
    def __init__(self, new_rule: Callable[[], Rule], clock: Callable[[], int]) -> None:
        self._users: dict[str, tuple[Rule, Lock]] = {}
        self._new_rule = new_rule
        self._clock = clock
        self._lock = Lock()

    def allow(self, user: str) -> bool:
        with self._lock:                            # only to find the entry
            if user not in self._users:
                self._users[user] = (self._new_rule(), Lock())
            rule, lock = self._users[user]
        with lock:                                  # other users do not wait
            return rule.allow(self._clock())        # look and count in one step
```

```java
int[] seconds = {7, 8, 9, 10, 11, 12, 17};
Map<String, Supplier<Rule>> rules = new LinkedHashMap<>();
rules.put("fixed window", () -> new FixedWindow(3, 10_000));
rules.put("window log", () -> new SlidingLog(3, 10_000));
rules.put("token bucket", () -> new TokenBucket(3, 10_000));
long[] now = {0};
rules.forEach((name, rule) -> {
    RateLimiter door = new RateLimiter(rule, () -> now[0]);
    StringBuilder passed = new StringBuilder();
    for (int s : seconds) {
        now[0] = s * 1000L;
        if (door.allow("Anna")) passed.append(" ").append(s);
    }
    System.out.println(name + " lets pass:" + passed);
});
now[0] = 0;
RateLimiter door = new RateLimiter(() -> new SlidingLog(100, 60_000), () -> now[0]);
List<Future<Boolean>> tries = new ArrayList<>();
try (ExecutorService pool = Executors.newFixedThreadPool(8)) {
    for (int i = 0; i < 500; i++) tries.add(pool.submit(() -> door.allow("Anna")));
}
System.out.println(tries.stream().filter(Future::resultNow).count() + " of 500 pass");
System.out.println("Ben passes: " + (door.allow("Ben") ? "yes" : "no"));
```
```python
seconds = [7, 8, 9, 10, 11, 12, 17]
rules: dict[str, Callable[[], Rule]] = {
    "fixed window": lambda: FixedWindow(3, 10_000),
    "window log": lambda: SlidingLog(3, 10_000),
    "token bucket": lambda: TokenBucket(3, 10_000),
}
now = [0]
for name, rule in rules.items():
    door = RateLimiter(rule, lambda: now[0])
    passed = []
    for s in seconds:
        now[0] = s * 1000
        if door.allow("Anna"):
            passed.append(str(s))
    print(f"{name} lets pass:", " ".join(passed))

now[0] = 0
door = RateLimiter(lambda: SlidingLog(100, 60_000), lambda: now[0])
with ThreadPoolExecutor(8) as pool:
    tries = [pool.submit(door.allow, "Anna") for _ in range(500)]
print(sum(t.result() for t in tries), "of 500 pass")
print("Ben passes:", "yes" if door.allow("Ben") else "no")
```
```text
fixed window lets pass: 7 8 9 10 11 12
window log lets pass: 7 8 9 17
token bucket lets pass: 7 8 9 11 17
100 of 500 pass
Ben passes: yes
```

## Change: request 100 and request 101 at once
::lanes Look first, count later: both pass
x: 0, 1, 2, 3, 4
lane thread 1 :: 0-1 count is 99; 2-3 99 + 1 = 100:ok
lane thread 2 :: 1-2 count is 99; 3-4 99 + 1 = 100:hot
mark 4: 101 requests passed, the count says 100
::

Looking and counting must be one step, so each user has a lock. It is held for less than a microsecond, and only requests of the **same** user ever wait for each other.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Paying customers may send more | the function that makes the rule gets the user and picks the numbers
{good} Two limits: 10 a second **and** 1,000 an hour | a rule that contains two rules, see [Composite](composite.html)
{tcp} "When may I try again?" | give back a time to wait instead of "no"
{warm} Millions of users come only once | throw away rules that nobody used for an hour
{hot} Ten servers | each server would allow 100. Count in a shared store such as Redis, with one atomic step there
::

## How to say it
> "The limiter keeps one small rule object for each user, and the rule is a strategy. A fixed window is simplest, but lets twice the limit pass at the edge. A log of times is exact, but needs memory for every request. My choice is the token bucket: two numbers for each user, short bursts are fine, and the average is right. Tokens are not filled by a timer, they are worked out from the time since the last look. Looking and counting happen under the lock of this user, and the clock is passed in."

## The official words
| They say | It means |
| **Throttling** | Slowing somebody down or saying no, because too many requests come |
| **Quota** | How many requests somebody may send in a certain time |
| **Leaky bucket** | A relative: requests drip out at a steady speed, without bursts |
| **Refill rate** | How many new tokens come in a second |
| **Race condition** | Two threads both see the count 99, and both pass |

!! Fixed window: simple, wrong at the edge. Log: exact, needs memory. Token bucket: two numbers, allows a short rush.
!! No timer is needed. Work out from the clock what has happened since the last look.
!! Look and count in one step, with one lock for each user.

?? Limit 100 a minute, fixed window. How many can pass within two seconds?
200. The first 100 come just before a window ends, the other 100 just after the next one has begun.
?? What is a burst, and which rule allows it?
Many requests in a very short time. A token bucket allows it up to its size, then only as fast as new tokens come.
?? How does a token bucket fill up without a timer?
At each request it takes the time since the last one, multiplies it by the speed, and adds that, up to the size of the bucket.
?? Why does the limiter get a function that makes rules and not one rule?
Every user needs a rule object with its own count. The function makes a fresh one when a new user comes.
?? Two requests see the count 99 at the same time. What is the cure?
A lock for this user around looking and counting. Then the second request sees 100 and gets a no.
