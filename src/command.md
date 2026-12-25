title: Command: an action you can keep
sum: Put a method call into an object. Then you can undo it, repeat it, store it, or run it tomorrow.
words: command pattern undo redo history invoker receiver macro queue action object button transaction log schedule memento
code: draw draw macro
---
A method call is over as soon as it has run. You cannot take it back, put it in a row or look at it later. The **command** pattern turns the call into an **object**: "forward 30" becomes a thing that you can hold, keep in a list, run and undo.

> ex: Say it or write it on a card|Anna calls through the house: "Water the plants!" The words are gone at once. If they write it on a card, the card can lie there until the evening, somebody else can do it, ten cards can wait in a row, and a card can be crossed out. A command object is such a card.

## The problem: the buttons call directly
A small robot draws on paper. The app has buttons, and each button calls the robot: `robot.forward(30)`, `robot.turn(90)`. That works, until these wishes come:

- "Undo the last step."
- "Repeat the last five steps."
- "Start the drawing at 8 o'clock."
- "Show me what was done today."

All four need the same thing: something that **remembers** the call.

::flow A direct call is gone. An object stays
zone direct call@0,0,1.4,0
zone command@0,1.4,2.8,1.4
Button:s@0,0 | Robot:hl@1.4,0
Button#2:s@0,1.4 | Forward 30:q@1.4,1.4 | Robot#2:hl@2.8,1.4
Button > Robot: forward(30)
Button#2 > Forward 30: makes
Forward 30 > Robot#2: run()
::

## The pattern
::uml Four roles
Remote:hl@0,0 | - done: Stack | - undone: Stack | + run(c) | + undo() | + redo()
interface Command:new@1.7,0 | + run() | + undo()
record Forward@0.6,1.1 | + cm: int
record Turn@1.7,1.1 | + degrees: int
Colour@2.8,1.1 | - wanted: String | - before: String
Robot@1.7,2.1 | + forward(cm) | + turn(degrees) | + pen(colour)
Remote o--> 0..* Command: keeps
Forward ..|> Command
Turn ..|> Command
Colour ..|> Command
Forward --> Robot
Turn --> Robot
Colour --> Robot
::

- **Command**: the interface with `run()` and `undo()`.
- **Concrete commands**: one small class per action. Each holds its numbers and knows the robot.
- **Receiver**: the one who does the real work (`Robot`).
- **Invoker**: the one who starts commands and keeps them (`Remote`). It knows only the interface.

```java
import java.util.*;

class Robot {                                             // the receiver
    private int x = 0, y = 0, angle = 0;                  // 0 = looks east, 90 = north
    private String pen = "blue";

    void forward(int cm) {
        switch (angle) {
            case 0 -> x += cm;
            case 90 -> y += cm;
            case 180 -> x -= cm;
            default -> y -= cm;
        }
    }
    void turn(int degrees) { angle = Math.floorMod(angle + degrees, 360); }
    void pen(String colour) { pen = colour; }
    String pen() { return pen; }
    String show() { return "at (" + x + ", " + y + "), looks " + angle + ", " + pen; }
}

interface Command {
    void run();
    void undo();
}

record Forward(Robot robot, int cm) implements Command {
    public void run() { robot.forward(cm); }
    public void undo() { robot.forward(-cm); }            // do the opposite
}
record Turn(Robot robot, int degrees) implements Command {
    public void run() { robot.turn(degrees); }
    public void undo() { robot.turn(-degrees); }
}
class Colour implements Command {
    private final Robot robot;
    private final String wanted;
    private String before;                                // remembered for undo
    Colour(Robot robot, String wanted) { this.robot = robot; this.wanted = wanted; }
    public void run() { before = robot.pen(); robot.pen(wanted); }
    public void undo() { robot.pen(before); }
}
```
```python
from abc import ABC, abstractmethod
from dataclasses import dataclass

class Robot:  # the receiver
    def __init__(self) -> None:
        self._x = 0
        self._y = 0
        self._angle = 0  # 0 = looks east, 90 = north
        self.pen = "blue"

    def forward(self, cm: int) -> None:
        dx, dy = {0: (1, 0), 90: (0, 1), 180: (-1, 0), 270: (0, -1)}[self._angle]
        self._x += dx * cm
        self._y += dy * cm

    def turn(self, degrees: int) -> None:
        self._angle = (self._angle + degrees) % 360

    def show(self) -> str:
        return f"at ({self._x}, {self._y}), looks {self._angle}, {self.pen}"

class Command(ABC):
    @abstractmethod
    def run(self) -> None: ...
    @abstractmethod
    def undo(self) -> None: ...

@dataclass(frozen=True)
class Forward(Command):
    robot: Robot
    cm: int
    def run(self) -> None:
        self.robot.forward(self.cm)
    def undo(self) -> None:
        self.robot.forward(-self.cm)  # do the opposite

@dataclass(frozen=True)
class Turn(Command):
    robot: Robot
    degrees: int
    def run(self) -> None:
        self.robot.turn(self.degrees)
    def undo(self) -> None:
        self.robot.turn(-self.degrees)

class Colour(Command):
    def __init__(self, robot: Robot, wanted: str) -> None:
        self._robot = robot
        self._wanted = wanted
        self._before = ""  # remembered for undo
    def run(self) -> None:
        self._before = self._robot.pen
        self._robot.pen = self._wanted
    def undo(self) -> None:
        self._robot.pen = self._before
```

Look at the two ways to undo. `Forward` does the **opposite**. `Colour` cannot guess the old colour, so it **remembers** it before the change.

## The remote control with undo and redo
```java
class Remote {                                            // the invoker
    private final Deque<Command> done = new ArrayDeque<>();
    private final Deque<Command> undone = new ArrayDeque<>();

    void run(Command c) {
        c.run();
        done.push(c);
        undone.clear();                                   // a new step ends the old future
    }
    void undo() {
        if (done.isEmpty()) return;
        Command c = done.pop();
        c.undo();
        undone.push(c);
    }
    void redo() {
        if (undone.isEmpty()) return;
        Command c = undone.pop();
        c.run();
        done.push(c);
    }
}

Robot robot = new Robot();
Remote remote = new Remote();
remote.run(new Forward(robot, 30));
remote.run(new Turn(robot, 90));
remote.run(new Forward(robot, 20));
remote.run(new Colour(robot, "red"));
System.out.println("4 steps:   " + robot.show());
remote.undo();
remote.undo();
System.out.println("2 x undo:  " + robot.show());
remote.redo();
System.out.println("1 x redo:  " + robot.show());
```
```python
class Remote:  # the invoker
    def __init__(self) -> None:
        self._done: list[Command] = []
        self._undone: list[Command] = []

    def run(self, c: Command) -> None:
        c.run()
        self._done.append(c)
        self._undone.clear()  # a new step ends the old future

    def undo(self) -> None:
        if not self._done:
            return
        c = self._done.pop()
        c.undo()
        self._undone.append(c)

    def redo(self) -> None:
        if not self._undone:
            return
        c = self._undone.pop()
        c.run()
        self._done.append(c)

robot = Robot()
remote = Remote()
remote.run(Forward(robot, 30))
remote.run(Turn(robot, 90))
remote.run(Forward(robot, 20))
remote.run(Colour(robot, "red"))
print(f"4 steps:   {robot.show()}")
remote.undo()
remote.undo()
print(f"2 x undo:  {robot.show()}")
remote.redo()
print(f"1 x redo:  {robot.show()}")
```
```text
4 steps:   at (30, 20), looks 90, red
2 x undo:  at (30, 0), looks 90, blue
1 x redo:  at (30, 20), looks 90, blue
```

::useq One step, then undo
app: App | r: Remote | f: Forward | robot: Robot
0>1: run(f)
1>2: run()
2>3: forward(20)
3-->2: done
2-->1: done
1>1: put f on "done"
1-->0: done
0>1: undo()
1>2: undo()
2>3: forward(-20)
3-->2: done
2-->1: done
1>1: move f to "undone"
1-->0: done
::

## Two stacks
A *stack* is a pile: the last thing you put on it comes off first. Exactly right for undo.

::stack The two piles, step by step
cols: what you press | done | undone
{plain} 4 steps | F30, T90, F20, red | empty
{tcp} undo | F30, T90, F20 | red
{tcp} undo | F30, T90 | red, F20
{good} redo | F30, T90, F20 | red
{warm} new step: F5 | F30, T90, F20, F5 | empty: the old future is gone
::

> warn: The step that people forget|After an undo, a **new** action must empty the "undone" pile. Otherwise a later redo would bring back steps that do not fit any more. Interviewers ask about it.

## Many commands in one
A square is four times "forward, turn". Put the steps into one command, and one press on undo takes the whole square back. This is the [composite](composite.html) idea.

```java
import java.util.*;

interface Command { void run(); void undo(); }

record Step(String name) implements Command {
    public void run() { System.out.print(name + " "); }
    public void undo() { System.out.print("un-" + name + " "); }
}

record Macro(List<Command> steps) implements Command {
    public void run() { steps.forEach(Command::run); }
    public void undo() {
        for (int i = steps.size() - 1; i >= 0; i--) steps.get(i).undo();   // backwards!
    }
}

Command corner = new Macro(List.of(new Step("forward"), new Step("turn")));
corner.run();
corner.undo();
System.out.println();
```
```python
from typing import Protocol

class Command(Protocol):
    def run(self) -> None: ...
    def undo(self) -> None: ...

class Step:
    def __init__(self, name: str) -> None:
        self._name = name
    def run(self) -> None:
        print(self._name, end=" ")
    def undo(self) -> None:
        print(f"un-{self._name}", end=" ")

class Macro:
    def __init__(self, steps: list[Command]) -> None:
        self._steps = steps
    def run(self) -> None:
        for step in self._steps:
            step.run()
    def undo(self) -> None:
        for step in reversed(self._steps):  # backwards!
            step.undo()

corner = Macro([Step("forward"), Step("turn")])
corner.run()
corner.undo()
print()
```
```text
forward turn un-turn un-forward 
```

::cells Undo walks backwards, like taking off shoes and then socks
row run: forward:ok, turn:ok
row undo: un-turn:warm, un-forward:warm
::

## What else objects can do
::flow One idea, five gifts
Command object:hl@1.5,1
Undo and redo:ok@0,0 | Queue for a worker:ok@1.5,0 | Run at 8 o'clock:ok@3,0
Write a log:ok@0,2 | Repeat after an error:ok@3,2
Command object > Undo and redo
Command object > Queue for a worker
Command object > Run at 8 o'clock
Command object > Write a log
Command object > Repeat after an error
::

If you need no undo, a function is enough: `Runnable` in Java, a function or `lambda` in Python. A thread pool takes exactly such commands: see [Thread pool](thread-pool.html).

## When not
One button, one action, no undo, no queue: call the method. Ten command classes for ten simple calls are only more to read.

> tip: Signal words in the task|*Undo, redo, history, queue, schedule, retry, macro, transaction.* Then say: "I make each action an object with run and undo, and keep two stacks."

## The official words
| They say | It means |
| **Decoupling** | The button does not know what the command does |
| **Client** | The part that makes the commands, here the app |
| **Compensating action** | A step that takes another one back, such as forward -20 |
| **Audit log** | A list of everything that was done, and when |
| **Deferred execution** | Make the action now, run it later |

!! A command is a method call as an object: with its data and the receiver inside.
!! Undo is either the opposite action or the remembered old value.
!! Two stacks: done and undone. A new action empties the undone stack.

?? Which four roles does the pattern have?
The command (interface), the concrete commands, the receiver that does the work, and the invoker that starts and keeps the commands.
?? Why does the Colour command need a field `before`?
From "red" alone nobody knows the old colour. So the command stores it before the change.
?? What must happen to the undone stack when a new command runs?
It is emptied. The undone steps do not fit to the new situation.
?? In which order are the steps of a macro undone?
Backwards: the last step first.
?? When is a simple function enough instead of a command class?
When you only want to run it later, and need no undo and no extra data.
