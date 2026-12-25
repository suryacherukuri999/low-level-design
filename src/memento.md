title: Memento: a photo of the old state
sum: Save an object and go back to it later, without showing its inside to anybody. And the copy mistake that everybody makes once.
words: memento pattern snapshot undo restore save point originator caretaker history deep copy shallow copy checkpoint version
code: one game game alias
---
You want to go back to an earlier moment: undo, load a game, cancel a form. The **memento** pattern makes a small object that holds the old state, like a photo. The important part: **nobody else can look inside or change it**.

> ex: A photo before you pull the cables out|Before you move the computer, you take a photo of the cables at the back. Later you plug everything in again as in the photo. You do not have to describe each cable to anybody. And whoever keeps the photo for you does not need to understand cables.

## The problem: who saves, must know everything
```java
import java.util.*;

class Game {
    public int level = 1, life = 100;             // public, so that somebody can save it
    public List<String> bag = new ArrayList<>();
}
// in the menu: int savedLevel = game.level; int savedLife = game.life; ...
```
```python
class Game:
    def __init__(self) -> None:
        self.level = 1  # public, so that somebody can save it
        self.life = 100
        self.bag: list[str] = []

# in the menu: saved_level = game.level; saved_life = game.life; ...
```

The save menu copies the fields one by one. So all fields must be public. And when the game gets a new field "gold", the menu forgets it: after loading, the gold is wrong.

## The pattern
::uml The game makes its own photos
Game:hl@0,0 | - level: int | - life: int | - bag: List | + save(): SavePoint | + load(s: SavePoint)
SavePoint:new@1.6,0 | - level: int | - life: int | - bag: List
SaveMenu@3.2,0 | - points: Stack | + save() | + back()
Game ..> SavePoint: makes and reads
SaveMenu o--> 0..* SavePoint: keeps
note N1@1.6,1.1 | Only the game can read a save point. For all others it is a closed box
N1 .. SavePoint
::

- **Originator**: the object with the state (`Game`). Only it makes and reads the photos.
- **Memento**: the photo (`SavePoint`). It never changes.
- **Caretaker**: the one who keeps the photos (`SaveMenu`). It does not look inside.

```java
import java.util.*;

class Game {
    private int level = 1, life = 100;
    private List<String> bag = new ArrayList<>();

    void fight(int damage) { life -= damage; }
    void find(String thing) { bag.add(thing); }
    void nextLevel() { level++; }

    SavePoint save() { return new SavePoint(level, life, List.copyOf(bag)); }   // a copy!
    void load(SavePoint s) {
        level = s.level;
        life = s.life;
        bag = new ArrayList<>(s.bag);                     // again a copy
    }
    @Override public String toString() {
        return "level " + level + ", life " + life + ", bag " + bag;
    }

    /** Everybody may hold it, only Game can read it: all fields are private. */
    static final class SavePoint {
        private final int level, life;
        private final List<String> bag;
        private SavePoint(int level, int life, List<String> bag) {
            this.level = level; this.life = life; this.bag = bag;
        }
    }
}

class SaveMenu {
    private static final int MAX = 20;
    private final Game game;
    private final Deque<Game.SavePoint> points = new ArrayDeque<>();
    SaveMenu(Game game) { this.game = game; }

    void save() {
        points.push(game.save());
        if (points.size() > MAX) points.removeLast();     // the oldest one goes
    }
    void back() { if (!points.isEmpty()) game.load(points.pop()); }
}
```
```python
from collections import deque
from dataclasses import dataclass

@dataclass(frozen=True)
class SavePoint:
    """Everybody may hold it. The underscore says: only Game reads it."""
    _level: int
    _life: int
    _bag: tuple[str, ...]

class Game:
    def __init__(self) -> None:
        self._level = 1
        self._life = 100
        self._bag: list[str] = []

    def fight(self, damage: int) -> None:
        self._life -= damage
    def find(self, thing: str) -> None:
        self._bag.append(thing)
    def next_level(self) -> None:
        self._level += 1

    def save(self) -> SavePoint:
        return SavePoint(self._level, self._life, tuple(self._bag))  # a copy!
    def load(self, s: SavePoint) -> None:
        self._level = s._level
        self._life = s._life
        self._bag = list(s._bag)  # again a copy

    def __str__(self) -> str:
        return f"level {self._level}, life {self._life}, bag [{', '.join(self._bag)}]"

class SaveMenu:
    def __init__(self, game: Game) -> None:
        self._game = game
        self._points: deque[SavePoint] = deque(maxlen=20)  # the oldest one goes

    def save(self) -> None:
        self._points.append(self._game.save())
    def back(self) -> None:
        if self._points:
            self._game.load(self._points.pop())
```

```java
Game game = new Game();
SaveMenu menu = new SaveMenu(game);
game.find("lamp");
game.nextLevel();
menu.save();                                              // before the dragon
game.find("sword");
game.fight(95);
System.out.println("after the fight: " + game);
menu.back();
System.out.println("loaded:          " + game);
```
```python
game = Game()
menu = SaveMenu(game)
game.find("lamp")
game.next_level()
menu.save()  # before the dragon
game.find("sword")
game.fight(95)
print(f"after the fight: {game}")
menu.back()
print(f"loaded:          {game}")
```
```text
after the fight: level 2, life 5, bag [lamp, sword]
loaded:          level 2, life 100, bag [lamp]
```

::useq The menu keeps the photo, but never opens it
Anna:actor | menu: SaveMenu | game: Game
0>1: save()
1>2: save()
2-->1: a SavePoint
1-->0: saved
0: loses against the dragon
0>1: back()
1>2: load(the SavePoint)
2-->1: done
1-->0: level 2, life 100
::

::lanes Going back in time
x: 0 min, 5 min, 10 min, 15 min, 20 min
lane First try :: 0-2 level 1 and 2:ok; 2-3 dragon wins:hot
lane Second try :: 3-4 from the save point:warm
mark 2: save
mark 3: back
::

The menu keeps the photos on a pile. The last one comes off first.

::cells The pile of save points
row save: S1:ok
row save again: S1, S2:ok
row save again: S1, S2, S3:ok
row back: S1, S2, S3:hot
row back: S1, S2:hot
note: "back" takes the last photo from the pile (red) and loads it
::

## The mistake that everybody makes once
Numbers are copied automatically. **Lists are not.** If the save point holds the *same* list as the game, the photo changes together with the game.

```java
import java.util.*;

List<String> bag = new ArrayList<>(List.of("lamp"));
List<String> photo = bag;                                 // not a copy: the same list
List<String> copy = List.copyOf(bag);
bag.add("sword");
System.out.println("photo " + photo + ", copy " + copy);
```
```python
bag = ["lamp"]
photo = bag  # not a copy: the same list
copy = list(bag)
bag.append("sword")
print(f"photo [{', '.join(photo)}], copy [{', '.join(copy)}]")
```
```text
photo [lamp, sword], copy [lamp]
```

::flow Same list, or a copy?
Game:s@0,0 | list 1:st@1.4,0.5 | Photo:bad@0,1
Game#2:s@2.7,0 | list 1#2:st@4,0
Photo#2:ok@2.7,1 | its own list:st@4,1
Game > list 1
Photo => list 1
Game#2 > list 1#2
Photo#2 +> its own list
::

If the list holds objects that can change (a sword with 30 uses left), copy those too. This is called a *deep copy*. See [Prototype](prototype.html).

## The price: memory
Each photo holds the complete state. If one state needs 2 MB, 500 undo steps need 1 GB.

::bars Memory for the undo history, one state = 2 MB
500 photos | 1,000 MB | 1000 | hot
only the last 20 | 40 MB | 40 | good
500 commands of 100 bytes | 0.05 MB | 0.05 | good
::

So: keep only the last 20, save only the changed parts, or remember the **actions** instead of the state. This leads back to the [command](command.html) pattern.

::stack Two ways to undo
cols: | Memento | Command
{tcp} Remembers | How it was | What was done
{tcp} Going back | Put the old state in place | Do the opposite
{good} Strong when | The opposite is hard to calculate | The state is large, the steps are small
{warm} Weak when | The state is large | Actions that cannot be reversed
::

Many programs mix them: commands for each step, and a photo every 100 steps.

## In design questions
Undo in a text editor, drafts, "back" in a booking form, saved versions in a [version control system](design-version-control.html). Databases do it as well: before a risky step they set a *savepoint*, and after an error they go back to it.

> tip: The sentence that counts|"The editor makes the snapshot itself, so its fields stay private. The history only stores it. The snapshot is immutable, and lists are copied."

## The official words
| They say | It means |
| **Checkpoint** | Another word for a save point |
| **Restore** | To put an old state back |
| **Shallow copy** | Both photos point to the same list. Here this is the mistake |
| **Serialization** | Turning a state into text or bytes, to store it in a file |
| **Encapsulation** | The fields stay private, although the state is saved |

!! The object makes and reads its own photos. Others only keep them.
!! A photo never changes. Lists inside must be copied.
!! Complete photos cost memory: limit their number, or store commands.

?? Who may read a memento?
Only the object that made it. The keeper stores it without looking inside.
?? What goes wrong if the save point holds the same list as the game?
Later changes in the game also change the saved list. Loading then brings back nothing old.
?? What are the three roles?
Originator (has the state), memento (the photo), caretaker (keeps the photos).
?? How do you stop the history from eating all memory?
Keep only the last steps, store only the changes, or remember commands instead of full states.
?? When is a memento better than a command for undo?
When the opposite of an action is hard to calculate, for example after a filter on a picture.
