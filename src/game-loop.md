title: Game loop: the heart that beats 60 times a second
sum: Read keys, move everything a little, draw. And why a ball must not fly faster on a faster computer.
words: game loop pattern frame fps delta time fixed time step update render input simulation tick accumulator snake
code: frames fixed
---
A normal program waits until somebody clicks. A game does not wait: the ball flies, even if you do nothing. The **game loop** keeps such a program alive. Again and again it does three things: **read** what the player did, **move** everything a little, **draw** the new picture.

> ex: A flip book|You draw a ball on 60 pages, each time a little further to the right. If you let the pages run through your fingers, the ball flies. The game loop draws such pages, but it paints each one only at the moment when you see it.

## The loop
::flow Three steps, again and again
Read keys:s@0,0 | Move everything:hl@1.5,0 | Draw:s@3,0
Wait a moment:p@1.5,1
Read keys > Move everything
Move everything > Draw
Draw > Wait a moment
Wait a moment > Read keys
::

One round is called a *frame*. Most games make 60 frames in a second, so one frame has about 16.7 ms (1000 / 60).

::lanes One frame at 60 frames per second
x: 0 ms, 4 ms, 8 ms, 12 ms, 16 ms
lane Frame 1 :: 0-0.5 keys; 0.5-1.5 move:hot; 1.5-3 draw:warm; 3-4 wait:dim
::

Compare it with a normal program:

::stack Two kinds of programs
cols: | waits for events | game loop
{tcp} Runs when | somebody clicks | always
{tcp} Example | form, web shop, chess | flying ball, traffic simulation
{plain} Computer does | nothing most of the time | 60 small steps a second
::

Chess and tic tac toe do **not** need a game loop. Nothing moves while the player thinks. A simple loop "ask for a move, do it, print the board" is enough. Snake does need one: the snake moves on its own.

## The trap: speed depends on the computer
The first idea: move the ball 5 pixels in each frame. On Anna's computer with 60 frames a second, it flies 300 pixels a second. Ben's old computer makes only 30 frames. There it flies 150.

The cure: tell the ball **how much time has passed**, and let it calculate. This time is called *delta time*, short `dt`.

```java
class Ball {
    double x = 0;
    static final double SPEED = 300;                      // pixels per second

    void moveByFrame() { x += 5; }                        // wrong: depends on the frames
    void moveByTime(double dt) { x += SPEED * dt; }       // right: depends on the time
}

for (int framesPerSecond : new int[] {60, 30}) {
    Ball a = new Ball(), b = new Ball();
    for (int i = 0; i < framesPerSecond; i++) {           // play one second
        a.moveByFrame();
        b.moveByTime(1.0 / framesPerSecond);
    }
    System.out.println(framesPerSecond + " frames: by frame " + Math.round(a.x)
            + " px, by time " + Math.round(b.x) + " px");
}
```
```python
class Ball:
    SPEED = 300  # pixels per second

    def __init__(self) -> None:
        self.x = 0.0

    def move_by_frame(self) -> None:
        self.x += 5  # wrong: depends on the frames

    def move_by_time(self, dt: float) -> None:
        self.x += self.SPEED * dt  # right: depends on the time

for frames_per_second in (60, 30):
    a, b = Ball(), Ball()
    for _ in range(frames_per_second):  # play one second
        a.move_by_frame()
        b.move_by_time(1 / frames_per_second)
    print(f"{frames_per_second} frames: by frame {round(a.x)} px, by time {round(b.x)} px")
```
```text
60 frames: by frame 300 px, by time 300 px
30 frames: by frame 150 px, by time 300 px
```

::plot Where is the ball after one second?
x: seconds
y: pixels
xt: 0=0, 0.5=0.5, 1=1
yt: 0=0, 150=150, 300=300
line by time, both computers [good]: 0 0, 0.5 150, 1 300
line by frame, slow computer [hot]: 0 0, 0.5 75, 1 150
::

## Steps of equal size
There is one more problem. If the computer is busy for a moment, `dt` becomes large, for example half a second. Then the ball jumps 150 pixels at once, right **through** a wall.

::cells One large step jumps through the wall
row small steps: ball, step 1, step 2, wall!:ok, :dim
row one big step: ball, :dim, :dim, wall:warm, lands here:hot
note: Small steps touch the wall and stop. The big step never stands on it, so nobody notices the wall
::

So good games move the world in **equal small steps**, for example always 20 ms. If a frame took 50 ms, they make two steps and keep the remaining 10 ms for the next round.

```java
class World {
    static final int STEP = 20;                           // ms, always the same
    static final int WALL = 100;
    private int x = 0, dir = 1, rest = 0, steps = 0;

    /** Called once per frame with the time since the last frame. */
    void frame(int passedMs) {
        rest += passedMs;
        while (rest >= STEP) {
            step();
            rest -= STEP;
        }
    }
    private void step() {                                 // 6 pixels in 20 ms
        x += 6 * dir;
        if (x >= WALL) { x = WALL; dir = -1; }            // hits the wall, flies back
        steps++;
    }
    String show() { return "x=" + x + " after " + steps + " steps, rest " + rest + " ms"; }
}

World world = new World();
for (int ms : new int[] {17, 17, 16, 250, 50, 90}) {      // 250: the computer was busy
    world.frame(ms);
    System.out.println(ms + " ms -> " + world.show());
}
```
```python
class World:
    STEP = 20  # ms, always the same
    WALL = 100

    def __init__(self) -> None:
        self._x = 0
        self._dir = 1
        self._rest = 0
        self._steps = 0

    def frame(self, passed_ms: int) -> None:
        """Called once per frame with the time since the last frame."""
        self._rest += passed_ms
        while self._rest >= self.STEP:
            self._step()
            self._rest -= self.STEP

    def _step(self) -> None:  # 6 pixels in 20 ms
        self._x += 6 * self._dir
        if self._x >= self.WALL:  # hits the wall, flies back
            self._x = self.WALL
            self._dir = -1
        self._steps += 1

    def show(self) -> str:
        return f"x={self._x} after {self._steps} steps, rest {self._rest} ms"

world = World()
for ms in (17, 17, 16, 250, 50, 90):  # 250: the computer was busy
    world.frame(ms)
    print(f"{ms} ms -> {world.show()}")
```
```text
17 ms -> x=0 after 0 steps, rest 17 ms
17 ms -> x=6 after 1 steps, rest 14 ms
16 ms -> x=12 after 2 steps, rest 10 ms
250 ms -> x=90 after 15 steps, rest 0 ms
50 ms -> x=100 after 17 steps, rest 10 ms
90 ms -> x=70 after 22 steps, rest 0 ms
```

Look at the fourth line: the computer was away for 250 ms. The world made 13 small steps to catch up, and no wall was missed.

::useq One frame that took 50 ms
loop: Loop | w: World | s: Screen
0>1: frame(50)
1>1: step 1, 20 ms
1>1: step 2, 20 ms
1: keeps 10 ms for later
1-->0: done
0>2: draw(world)
2-->0: done
::

Another good effect: equal steps make the game **repeatable**. The same keys give the same game, on each computer. Tests and online games need this.

## As a design
::uml The loop knows only two small interfaces
GameLoop:hl@0,0 | - running: boolean | + run() | + stop()
interface World@1.6,0 | + frame(ms: int)
interface Screen@1.6,1 | + draw(w: World)
SnakeWorld@3.1,0
ConsoleScreen@3.1,1
GameLoop --> World: moves
GameLoop --> Screen: draws
SnakeWorld ..|> World
ConsoleScreen ..|> Screen
::

The loop is the same for each game. Moving and drawing are separate, like model and view in [MVC](mvc.html). And because `frame` gets the time from outside, a test can play one hour in a second.

## In interviews
You need this rarely: Snake, Tetris, or a simulation of elevators and traffic. There, one step is often called a *tick*: `system.tick()` moves everything by one second. Your demo calls `tick()` ten times and prints the state. That is a game loop with you as the clock.

> tip: Use tick() in design questions|For elevators and traffic lights, do not use real threads and `sleep` in the demo. Write a method `tick()` and call it in a loop. The output is always the same, and the interviewer can follow it.

## The official words
| They say | It means |
| **FPS (frames per second)** | How many pictures are drawn in one second |
| **Update, render** | The usual names for "move everything" and "draw" |
| **Fixed time step** | The world always moves in equal small steps |
| **Accumulator** | The rest of the time that waits for the next step |
| **Deterministic** | The same keys always give the same game |

!! The loop: read keys, move everything a little, draw. Again and again.
!! Movement depends on the time that passed, never on the number of frames.
!! Equal small steps make the game safe and repeatable. In interviews, tick() plays this role.

?? What are the three steps of a game loop?
Read the input, move the world a little, draw the picture.
?? Why must a ball not move "5 pixels per frame"?
On a computer with more frames it would be faster. It must move by the time that has passed.
?? What goes wrong with one very large step?
The ball can jump over a wall without touching it.
?? How does the loop with equal steps handle a frame of 50 ms with steps of 20 ms?
It makes two steps and keeps the remaining 10 ms for the next frame.
?? Does a chess game need a game loop?
No. Nothing moves while a player thinks. It can simply wait for the next move.
